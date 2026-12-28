import aws from "@pulumi/aws"
import pulumi from "@pulumi/pulumi"
import type { createServices } from "./services.ts"

export function githubRoles(app?: {
  host: aws.ec2.Instance
  services: ReturnType<typeof createServices>
  release: aws.ssm.Parameter
}) {
  const account = aws.getCallerIdentityOutput().accountId
  const region = aws.config.requireRegion()
  const project = pulumi.getProject()
  const cluster = `${project}-${pulumi.getStack()}`
  const ecs = pulumi.interpolate`arn:aws:ecs:${region}:${account}`
  const serviceArn = (name: string) =>
    pulumi.interpolate`${ecs}:service/${cluster}/${name}`
  const issuer = "token.actions.githubusercontent.com"
  const repository = new pulumi.Config().require("repository", {
    pattern: /^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+$/,
  })

  function role(
    name: string,
    subjects: string[],
    statements: aws.iam.PolicyStatement[]
  ) {
    const identity = new aws.iam.Role(name, {
      assumeRolePolicy: pulumi.jsonStringify({
        Version: "2012-10-17",
        Statement: [
          {
            Effect: "Allow",
            Principal: {
              Federated: pulumi.interpolate`arn:aws:iam::${account}:oidc-provider/${issuer}`,
            },
            Action: "sts:AssumeRoleWithWebIdentity",
            Condition: {
              StringEquals: {
                [`${issuer}:aud`]: "sts.amazonaws.com",
                [`${issuer}:sub`]: subjects.map(
                  (subject) => `repo:${repository}:${subject}`
                ),
              },
            },
          },
        ],
      }),
    })
    new aws.iam.RolePolicy(name, {
      role: identity.name,
      policy: pulumi.jsonStringify({
        Version: "2012-10-17",
        Statement: statements,
      }),
    })
    return identity.arn
  }

  const apps = ["front", "back-a", "back-b"]
  const read: aws.iam.PolicyStatement[] = app
    ? [
        {
          Effect: "Allow",
          Action: "ssm:GetParameter",
          Resource: app.release.arn,
        },
        {
          Effect: "Allow",
          Action: "ecs:DescribeServices",
          Resource: apps.map(serviceArn),
        },
        {
          Effect: "Allow",
          Action: "ecs:DescribeTaskDefinition",
          Resource: "*",
        },
      ]
    : []

  const build = role(
    "github-build",
    ["ref:refs/heads/main"],
    [
      { Effect: "Allow", Action: "ecr:GetAuthorizationToken", Resource: "*" },
      {
        Effect: "Allow",
        Action: [
          "ecr:BatchCheckLayerAvailability",
          "ecr:BatchGetImage",
          "ecr:GetDownloadUrlForLayer",
          "ecr:InitiateLayerUpload",
          "ecr:UploadLayerPart",
          "ecr:CompleteLayerUpload",
          "ecr:PutImage",
        ],
        Resource: ["front", "back"].map(
          (name) =>
            pulumi.interpolate`arn:aws:ecr:${region}:${account}:repository/${project}-${name}`
        ),
      },
      ...read,
    ]
  )

  if (!app) return { build }

  const { host, services, release } = app
  const definitions = [services.front, services.back]
  const deploy = role(
    "github-deploy",
    ["environment:production"],
    [
      ...read,
      {
        Effect: "Allow",
        Action: ["ecs:UpdateService", "ecs:ListServiceDeployments"],
        Resource: apps.map(serviceArn),
      },
      {
        Effect: "Allow",
        Action: [
          "ecs:DescribeServiceDeployments",
          "ecs:DescribeServiceRevisions",
          "ecs:ContinueServiceDeployment",
          "ecs:StopServiceDeployment",
        ],
        Resource: apps.flatMap((name) => [
          serviceArn(name),
          pulumi.interpolate`${ecs}:service-deployment/${cluster}/${name}/*`,
          pulumi.interpolate`${ecs}:service-revision/${cluster}/${name}/*`,
        ]),
      },
      {
        Effect: "Allow",
        Action: "ecs:RegisterTaskDefinition",
        Resource: definitions.map(
          (task) => pulumi.interpolate`${ecs}:task-definition/${task.family}:*`
        ),
      },
      {
        Effect: "Allow",
        Action: "ecs:ListContainerInstances",
        Resource: pulumi.interpolate`${ecs}:cluster/${cluster}`,
      },
      {
        Effect: "Allow",
        Action: "ecs:DescribeContainerInstances",
        Resource: pulumi.interpolate`${ecs}:container-instance/${cluster}/*`,
      },
      {
        Effect: "Allow",
        Action: "iam:PassRole",
        Resource: definitions.map((task) =>
          task.executionRoleArn.apply((arn) => arn!)
        ),
        Condition: {
          StringEquals: { "iam:PassedToService": "ecs-tasks.amazonaws.com" },
        },
      },
      {
        Effect: "Allow",
        Action: "cloudwatch:DescribeAlarms",
        Resource: services.alarms.map((alarm) => alarm.arn),
      },
      {
        Effect: "Allow",
        Action: "ssm:StartSession",
        Resource: [
          host.arn,
          `arn:aws:ssm:${region}::document/AWS-StartPortForwardingSession`,
        ],
      },
      {
        Effect: "Allow",
        Action: "ssm:TerminateSession",
        Resource: pulumi.interpolate`arn:aws:ssm:${region}:${account}:session/\${aws:userid}-*`,
      },
      {
        Effect: "Allow",
        Action: ["ssm:PutParameter", "ssm:DeleteParameter"],
        Resource: pulumi.interpolate`${release.arn}-pending`,
      },
    ]
  )
  return { build, deploy, releaseParameter: release.name }
}
