import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { test } from "node:test"
import pulumi from "@pulumi/pulumi"

const resources = []
await pulumi.runtime.setMocks(
  {
    newResource({ type, name, inputs, id }) {
      resources.push({ type, name, inputs, id })
      return {
        id: id || name + "-id",
        state: {
          ...inputs,
          arn: "arn:mock:" + name,
          name: inputs.name ?? name,
          publicIp: "192.0.2.1",
          repositoryUrl: "mock/front",
          result: "x".repeat(48),
        },
      }
    },
    call({ token, inputs }) {
      if (token.endsWith(":getDnsRecords")) {
        assert.equal(inputs.zoneId, "test-zone")
        assert.deepEqual(inputs.name, { exact: "app.example.org" })
        assert.equal(inputs.type, "A")
        return { results: [{ id: "existing-record", type: "A" }] }
      }
      if (token.endsWith(":getInternetGateway")) {
        assert.deepEqual(inputs.filters, [
          { name: "attachment.vpc-id", values: ["vpc-test"] },
        ])
        return { id: "igw-test" }
      }
      return {
        ...inputs,
        accountId: "123456789012",
        availabilityZone: "ap-northeast-2a",
        vpcId: "vpc-test",
        insecureValue: "ami-test",
        repositoryUrl: "mock/back",
      }
    },
  },
  "trading",
  "prod"
)
pulumi.runtime.setAllConfig({
  "aws:region": "ap-northeast-2",
  "trading:publicSubnetId": "subnet-test",
  "trading:domain": "app.example.org",
  "trading:zoneId": "test-zone",
  "trading:repository": "example/demo",
  "trading:appSubnetCidr": "192.0.2.0/24",
  "trading:appPrivateIp": "192.0.2.35",
  "trading:initialCommit": "c".repeat(40),
  "trading:frontDigest": "sha256:" + "a".repeat(64),
  "trading:backDigest": "sha256:" + "b".repeat(64),
})
await pulumi.runtime.runInPulumiStack(async () => import("./index.ts"))
await pulumi.runtime.disconnect()

function byType(type) {
  return resources.filter((resource) => resource.type.endsWith(":" + type))
}
function find(type, name) {
  return byType(type).find((resource) => resource.name === name).inputs
}
function container(name) {
  return JSON.parse(find("TaskDefinition", name).containerDefinitions)[0]
}

test("두 서버가 각각 공인 IPv4를 사용하고 앱 서버는 인터넷 게이트웨이로 직접 나간다", () => {
  assert.equal(byType("Instance").length, 2)
  const edge = find("Instance", "edge")
  const host = find("Instance", "ecs-host")
  assert.equal(
    find("Eip", "edge-ip").networkInterface,
    edge.primaryNetworkInterface.networkInterfaceId
  )
  assert.equal(host.associatePublicIpAddress, true)
  assert.equal(host.privateIp, "192.0.2.35")
  assert.equal(find("Subnet", "apps").cidrBlock, "192.0.2.0/24")
  assert.ok(edge.userData.includes("SITE=app.example.org\n"))
  assert.equal(host.subnetId, find("RouteTableAssociation", "apps").subnetId)
  assert.deepEqual(find("RouteTable", "apps").routes, [
    { cidrBlock: "0.0.0.0/0", gatewayId: "igw-test" },
  ])
  assert.notEqual(find("NetworkInterface", "edge").sourceDestCheck, false)
  assert.doesNotMatch(edge.userData, /MASQUERADE|ip_forward|iptables-services/)
  assert.ok(edge.userData.includes("APP_IP=" + host.privateIp + "\n"))
})

test("기존 A 레코드 하나를 가져와 프록시 없이 앞단 서버의 고정 IP에 연결한다", () => {
  const records = byType("DnsRecord")
  assert.equal(records.length, 1)
  assert.equal(records[0].id, "test-zone/existing-record")
  assert.deepEqual(records[0].inputs, {
    zoneId: "test-zone",
    name: "app.example.org",
    type: "A",
    content: "192.0.2.1",
    proxied: false,
    ttl: 1,
  })
})

test("외부에는 Caddy의 HTTPS 포트만 연다", () => {
  assert.equal(find("SecurityGroup", "edge").ingress.length, 1)
  const exposed = byType("SecurityGroup").flatMap(({ name, inputs }) =>
    inputs.ingress
      .filter((rule) => rule.cidrBlocks?.includes("0.0.0.0/0"))
      .map((rule) => [name, rule.protocol, rule.fromPort, rule.toPort])
  )
  assert.deepEqual(exposed, [["edge", "tcp", 443, 443]])
  const inbound = find("SecurityGroup", "ecs-host").ingress
  assert.deepEqual(
    inbound
      .filter((rule) => !rule.self)
      .map((rule) => [rule.securityGroups, rule.fromPort, rule.toPort]),
    [[["edge-id"], 8080, 8080]]
  )
  for (const { inputs } of byType("Instance")) {
    execFileSync("bash", ["-n"], { input: inputs.userData })
    assert.equal(inputs.metadataOptions.httpTokens, "required")
  }
})

test("외부 Caddy 서버는 TCP 443과 앱 서버의 TCP 8080으로만 연결을 시작할 수 있다", () => {
  const host = find("Instance", "ecs-host")
  const rules = find("SecurityGroup", "edge").egress
  assert.deepEqual(rules, [
    { protocol: "tcp", fromPort: 443, toPort: 443, cidrBlocks: ["0.0.0.0/0"] },
    {
      protocol: "tcp",
      fromPort: 8080,
      toPort: 8080,
      cidrBlocks: [host.privateIp + "/32"],
    },
  ])
})

test("앱 서버는 외부에 HTTPS와 한국투자증권 포트만 열고 동적 포트는 같은 보안 그룹으로 제한한다", () => {
  const host = find("Instance", "ecs-host")
  assert.deepEqual(host.vpcSecurityGroupIds, ["ecs-host-id"])
  const { egress, ingress } = find("SecurityGroup", "ecs-host")
  const internal = {
    protocol: "tcp",
    fromPort: 32768,
    toPort: 65535,
    self: true,
  }
  assert.deepEqual(
    ingress.filter((rule) => rule.self),
    [internal]
  )
  assert.deepEqual(egress, [
    { protocol: "tcp", fromPort: 443, toPort: 443, cidrBlocks: ["0.0.0.0/0"] },
    {
      protocol: "tcp",
      fromPort: 9443,
      toPort: 9443,
      cidrBlocks: ["0.0.0.0/0"],
    },
    {
      protocol: "tcp",
      fromPort: 21000,
      toPort: 21000,
      cidrBlocks: ["0.0.0.0/0"],
    },
    internal,
  ])
})

test("서비스별 메모리 상한은 Service Connect 프록시를 포함한 태스크 단위로 설정한다", () => {
  assert.equal(find("TaskDefinition", "front").memory, "360")
  assert.equal(
    container("front").environment.find((e) => e.name === "NODE_OPTIONS")
      ?.value,
    "--max-old-space-size=160"
  )
  assert.equal(find("TaskDefinition", "back").memory, "300")
  assert.equal(find("TaskDefinition", "caddy").memory, "120")
})

test("세 컨테이너의 권한 설정은 ECS가 반환하는 빈 추가 권한 목록과 일치한다", () => {
  for (const name of ["front", "back", "caddy"]) {
    assert.deepEqual(container(name).linuxParameters.capabilities, {
      add: [],
      drop: ["ALL"],
    })
  }
})

test("신구 프론트와 백엔드가 함께 떠도 앱 서버의 CPU와 메모리 예약 한도를 넘지 않는다", () => {
  const front = Number(find("TaskDefinition", "front").cpu)
  const back = Number(find("TaskDefinition", "back").cpu)
  const caddy = Number(find("TaskDefinition", "caddy").cpu)
  assert.ok(2 * (front + back) + caddy <= 2048)
  const memory = (name) => Number(find("TaskDefinition", name).memory)
  assert.ok(
    2 * (memory("front") + memory("back")) + memory("caddy") + 384 <= 2048
  )
})

test("프론트와 백엔드는 각 컨테이너의 /health를 검사한다", () => {
  for (const name of ["front", "back"]) {
    assert.equal(
      container(name).environment.find((e) => e.name === "RELEASE_ID").value,
      "c".repeat(40)
    )
    const { command } = container(name).healthCheck
    assert.ok(command.at(-1).includes("http://127.0.0.1:8080/health"))
  }
})

test("서비스 최초 생성 시 전환 승인을 기다리지 않고 정상 상태에 도달해야 한다", () => {
  for (const name of ["front", "back-a", "back-b"]) {
    const app = find("Service", name)
    assert.equal(app.waitForSteadyState, true)
    assert.equal(app.deploymentConfiguration.lifecycleHooks, undefined)
    assert.equal(app.deploymentConfiguration.bakeTimeInMinutes, "5")
    assert.equal(
      find("TaskDefinition", name === "front" ? "front" : "back").skipDestroy,
      true
    )
  }
})

test("배포 파라미터에 호스트와 클러스터, 기준 태스크 정의, 인프라 버전을 기록한다", () => {
  const parameter = find("Parameter", "release")
  assert.equal(parameter.name, "/trading/prod/ecs/release")
  const release = JSON.parse(parameter.insecureValue)
  assert.match(release.revision, /^[a-f0-9]{64}$/)
  assert.deepEqual(release, {
    host: "ecs-host-id",
    cluster: "trading-prod",
    front: "arn:mock:front",
    back: "arn:mock:back",
    revision: release.revision,
  })
})

test("main에서 이미지를 빌드하고 production에서만 서비스 세 개를 교체한다", () => {
  for (const [role, subject] of [
    ["github-build", "ref:refs/heads/main"],
    ["github-deploy", "environment:production"],
  ]) {
    const trust = JSON.parse(find("Role", role).assumeRolePolicy)
    assert.deepEqual(
      trust.Statement[0].Condition.StringEquals[
        "token.actions.githubusercontent.com:sub"
      ],
      [`repo:example/demo:${subject}`]
    )
    const { Statement } = JSON.parse(find("RolePolicy", role).policy)
    const resources = (action) =>
      Statement.filter((s) => [s.Action].flat().includes(action)).flatMap(
        (s) => s.Resource
      )
    assert.deepEqual(
      resources("ecs:UpdateService"),
      role === "github-build"
        ? []
        : ["front", "back-a", "back-b"].map(
            (name) =>
              `arn:aws:ecs:ap-northeast-2:123456789012:service/trading-prod/${name}`
          )
    )
    assert.deepEqual(resources("ssm:GetParameter"), ["arn:mock:release"])
  }
})

test("예비 백엔드는 평소에 꺼두고 두 주소를 별도로 등록한다", () => {
  const a = find("Service", "back-a")
  const b = find("Service", "back-b")
  assert.equal(a.desiredCount, 1)
  assert.equal(b.desiredCount, 0)
  assert.equal(a.taskDefinition, b.taskDefinition)
  for (const app of [a, b]) {
    const route = app.serviceConnectConfiguration.services[0]
    assert.equal(route.portName, "back")
    assert.deepEqual(route.clientAlias, [{ dnsName: app.name, port: 4000 }])
  }
  const front = find("Service", "front")
  assert.deepEqual(front.alarms.alarmNames, [
    "front-5xx",
    "back-a-5xx",
    "back-b-5xx",
  ])
  assert.equal(
    container("front").environment.find((e) => e.name === "API_BASE_URL").value,
    "http://back-a:4000"
  )
  assert.equal(container("caddy").portMappings[1].hostPort, 8081)
  const config = container("caddy").command[0]
  const [external, internal] = config.split(":8081 {")
  assert.match(external, /header_up -X-Release-Preview/)
  assert.match(external, /header_up -X-Release-Probe/)
  assert.match(
    internal,
    /request_header @front X-Amzn-Ecs-Blue-Green-Test true/
  )
})

test("두 앱은 ECS가 트래픽을 전환하며 배포 실패 시 이전 버전으로 복구한다", () => {
  for (const name of ["front", "back-a", "back-b"]) {
    const service = find("Service", name)
    assert.equal(service.deploymentConfiguration.strategy, "BLUE_GREEN")
    assert.equal(service.deploymentCircuitBreaker.rollback, true)
    assert.equal(service.alarms.rollback, true)
    assert.equal(
      service.serviceConnectConfiguration.services[0].timeout
        .perRequestTimeoutSeconds,
      0
    )
  }
})

test("인증 키는 필요한 서비스에만 주입하고 Caddy는 프론트에만 연결한다", () => {
  const keys = (name) => container(name).secrets.map((secret) => secret.name)
  assert.deepEqual(keys("front"), ["BACKEND_SERVICE_TOKEN", "VISIT_PASSWORD"])
  assert.ok(keys("back").includes("BACKEND_SERVICE_TOKEN"))
  assert.ok(!keys("back").includes("VISIT_PASSWORD"))
  assert.deepEqual(keys("caddy"), [])
  assert.match(container("caddy").command[0], /reverse_proxy front:3000/)
  assert.doesNotMatch(container("caddy").command[0], /back:4000/)
  for (const host of ["edge", "ecs-host"]) {
    const policy = find("RolePolicy", host + "-deny-secrets")
    assert.equal(policy.role, host)
    assert.deepEqual(JSON.parse(policy.policy).Statement, [
      {
        Effect: "Deny",
        Action: "ssm:GetParameter*",
        Resource: "arn:aws:ssm:*:*:parameter/trading/*",
      },
    ])
  }
})
