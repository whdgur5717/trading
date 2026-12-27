import { readFileSync } from "node:fs"
import aws from "@pulumi/aws"
import type { ContainerDefinition } from "@pulumi/aws/ecs/container.js"
import pulumi from "@pulumi/pulumi"
import random from "@pulumi/random"

type Services = {
  cluster: aws.ecs.Cluster
  namespace: aws.servicediscovery.HttpNamespace
  host: aws.ec2.Instance
  domain: string
  initialCommit: string
  frontImage: pulumi.Output<string>
  backImage: pulumi.Output<string>
}

function secret(name: string, path: string) {
  const value = new random.RandomPassword(name, { length: 48, special: false })
  return new aws.ssm.Parameter(name, {
    name: path,
    type: "SecureString",
    value: value.result,
  })
}

function executionRole(name: string, parameters: pulumi.Input<string>[]) {
  const role = new aws.iam.Role(name, {
    assumeRolePolicy: aws.iam.assumeRolePolicyForPrincipal({
      Service: "ecs-tasks.amazonaws.com",
    }),
  })
  const access = new aws.iam.RolePolicyAttachment(name, {
    role: role.name,
    policyArn:
      "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy",
  })
  const permissions: pulumi.Resource[] = [access]
  if (parameters.length) {
    permissions.push(
      new aws.iam.RolePolicy(name, {
        role: role.name,
        policy: pulumi.jsonStringify({
          Version: "2012-10-17",
          Statement: [
            {
              Effect: "Allow",
              Action: "ssm:GetParameters",
              Resource: parameters,
            },
          ],
        }),
      })
    )
  }
  return { role, permissions }
}

export function createServices({
  cluster,
  namespace,
  host,
  domain,
  initialCommit,
  frontImage,
  backImage,
}: Services) {
  const project = pulumi.getProject()
  const stack = pulumi.getStack()
  const region = aws.config.requireRegion()
  const account = aws.getCallerIdentityOutput().accountId
  const serviceToken = secret(
    "service-token",
    `/${project}/${stack}/ecs/service-token`
  )
  const session = secret(
    "visit-password",
    `/${project}/${stack}/ecs/visit-password`
  )
  const token = { name: "BACKEND_SERVICE_TOKEN", valueFrom: serviceToken.arn }
  const backendSecrets = [
    "APP_KEY",
    "APP_SECRET",
    "KIS_REST_BASE_URL",
    "KIS_WS_URL",
    "DART_API_KEY",
    "PUBLIC_DATA_SERVICE_KEY",
  ].map((name) => ({
    name,
    valueFrom: pulumi.interpolate`arn:aws:ssm:${region}:${account}:parameter/${project}/${stack}/back/${name}`,
  }))
  const secrets = {
    back: [...backendSecrets, token],
    front: [token, { name: "VISIT_PASSWORD", valueFrom: session.arn }],
    caddy: [],
  }

  function task(
    container: Omit<ContainerDefinition, "name"> & {
      name: keyof typeof secrets
    },
    { cpu, memory }: { cpu: number; memory: number }
  ) {
    const { name } = container
    const logName = `/${project}/${stack}/${name}`
    const logs =
      name === "back"
        ? aws.cloudwatch.LogGroup.get(name, logName)
        : new aws.cloudwatch.LogGroup(name, {
            name: logName,
            retentionInDays: 30,
          })
    const execution = executionRole(
      `${name}-execution`,
      secrets[name].map((s) => s.valueFrom)
    )
    const definition: ContainerDefinition = {
      ...container,
      essential: true,
      dockerSecurityOptions: ["no-new-privileges"],
      secrets: secrets[name],
      linuxParameters: {
        initProcessEnabled: true,
        capabilities: { drop: ["ALL"] },
        ...container.linuxParameters,
      },
      logConfiguration: {
        logDriver: "awslogs",
        options: {
          "awslogs-group": logs.name,
          "awslogs-region": region,
          "awslogs-stream-prefix": "ecs",
          mode: "non-blocking",
          "max-buffer-size": "4m",
        },
      },
    }
    return new aws.ecs.TaskDefinition(
      name,
      {
        skipDestroy: name !== "caddy",
        family: pulumi.interpolate`${cluster.name}-${name}`,
        requiresCompatibilities: ["EC2"],
        runtimePlatform: {
          cpuArchitecture: "ARM64",
          operatingSystemFamily: "LINUX",
        },
        networkMode: "bridge",
        executionRoleArn: execution.role.arn,
        cpu: String(cpu),
        memory: String(memory),
        containerDefinitions: pulumi.jsonStringify([definition]),
      },
      { dependsOn: execution.permissions }
    )
  }

  function appTask(name: "front" | "back", image: pulumi.Output<string>) {
    const isBack = name === "back"
    return task(
      {
        name,
        image,
        environment: [
          { name: "PORT", value: "8080" },
          { name: "NODE_ENV", value: "production" },
          { name: "RELEASE_ID", value: initialCommit },
          { name: "TRADING_ECS", value: "1" },
          ...(isBack
            ? [{ name: "HOST", value: "0.0.0.0" }]
            : [
                { name: "HOSTNAME", value: "0.0.0.0" },
                { name: "APP_ORIGIN", value: `https://${domain}` },
                { name: "API_BASE_URL", value: "http://back-a:4000" },
              ]),
        ],
        command: isBack ? ["node", "dist/src/main.js"] : undefined,
        portMappings: [
          { name, containerPort: 8080, hostPort: 0, appProtocol: "http" },
        ],
        stopTimeout: 60,
        healthCheck: {
          command: [
            "CMD",
            "node",
            "-e",
            "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.status===200?0:1)).catch(()=>process.exit(1))",
          ],
          startPeriod: 30,
          interval: 10,
          timeout: 3,
          retries: 3,
        },
      },
      isBack ? { cpu: 380, memory: 300 } : { cpu: 460, memory: 360 }
    )
  }

  const back = appTask("back", backImage)
  const front = appTask("front", frontImage)

  function app(
    name: "front" | "back-a" | "back-b",
    dependencies: pulumi.Resource[],
    backendAlarms: pulumi.Input<string>[] = []
  ) {
    const isBack = name !== "front"
    const definition = isBack ? back : front
    const discoveryName = pulumi.interpolate`${cluster.name}-${name}`
    const errors = new aws.cloudwatch.MetricAlarm(`${name}-5xx`, {
      namespace: "AWS/ECS",
      metricName: "HTTPCode_Target_5XX_Count",
      dimensions: { TargetDiscoveryName: discoveryName },
      statistic: "Sum",
      period: 60,
      evaluationPeriods: 5,
      datapointsToAlarm: 1,
      threshold: 1,
      comparisonOperator: "GreaterThanOrEqualToThreshold",
      treatMissingData: "notBreaching",
    })
    const service = new aws.ecs.Service(
      name,
      {
        name,
        cluster: cluster.arn,
        launchType: "EC2",
        desiredCount: name === "back-b" ? 0 : 1,
        taskDefinition: definition.arn,
        deploymentController: { type: "ECS" },
        deploymentConfiguration: {
          strategy: "BLUE_GREEN",
          bakeTimeInMinutes: "5",
          lifecycleHooks: [
            {
              targetType: "PAUSE",
              lifecycleStages: ["PRE_PRODUCTION_TRAFFIC_SHIFT"],
              timeoutConfiguration: {
                timeoutInMinutes: "5",
                action: "ROLLBACK",
              },
            },
          ],
        },
        deploymentCircuitBreaker: { enable: true, rollback: true },
        alarms: {
          enable: true,
          rollback: true,
          alarmNames: [errors.name, ...backendAlarms],
        },
        waitForSteadyState: true,
        serviceConnectConfiguration: {
          enabled: true,
          namespace: namespace.arn,
          services: [
            {
              portName: isBack ? "back" : "front",
              discoveryName,
              clientAlias: [{ dnsName: name, port: isBack ? 4000 : 3000 }],
              // SSE 응답은 연결된 동안 끝나지 않는다.
              timeout: { perRequestTimeoutSeconds: 0 },
            },
          ],
        },
      },
      {
        dependsOn: dependencies,
        // 최초 생성 후 실행 중인 리비전은 ECS 배포가 관리한다.
        ignoreChanges: ["taskDefinition", "desiredCount"],
        customTimeouts: { create: "30m", update: "30m" },
      }
    )
    return { service, alarm: errors }
  }

  // 두 주소를 먼저 등록해야 기존 프론트도 두 엔드포인트를 발견할 수 있다.
  const a = app("back-a", [host])
  const b = app("back-b", [host])
  const web = app("front", [a.service, b.service], [a.alarm.name, b.alarm.name])

  const caddyfile = readFileSync(
    new URL("./Ingress.Caddyfile", import.meta.url),
    "utf8"
  )
  const gateway = task(
    {
      name: "caddy",
      image: "caddy:2.11.9-alpine",
      user: "1000:1000",
      entryPoint: ["sh", "-ec"],
      command: [
        `exec caddy run --config - --adapter caddyfile <<'EOF_CADDY'
${caddyfile}
EOF_CADDY`,
      ],
      portMappings: [
        { hostPort: 8080, containerPort: 8080 },
        { hostPort: 8081, containerPort: 8081 },
      ],
      healthCheck: {
        command: [
          "CMD",
          "wget",
          "-qO-",
          "http://127.0.0.1:8080/_ingress/health",
        ],
        interval: 10,
        timeout: 3,
        retries: 3,
      },
    },
    { cpu: 320, memory: 120 }
  )

  // 외부 Caddy는 고정 사설 포트만 사용한다. 이 클라이언트가 Service Connect의
  // 프론트 배포 전환을 따르며 백엔드로 직접 연결하는 경로는 두지 않는다.
  const ingress = new aws.ecs.Service(
    "caddy",
    {
      name: "caddy",
      cluster: cluster.arn,
      launchType: "EC2",
      desiredCount: 1,
      taskDefinition: gateway.arn,
      serviceConnectConfiguration: { enabled: true, namespace: namespace.arn },
      deploymentMinimumHealthyPercent: 0,
      deploymentMaximumPercent: 100,
      deploymentCircuitBreaker: { enable: true, rollback: true },
      waitForSteadyState: true,
    },
    { dependsOn: [web.service] }
  )
  return { front, back, ingress, alarms: [web.alarm, a.alarm, b.alarm] }
}
