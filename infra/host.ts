import { readFileSync } from "node:fs"
import aws from "@pulumi/aws"
import pulumi from "@pulumi/pulumi"
import { instanceProfile } from "./instance-profile.ts"
import type { createNetwork } from "./network.ts"

export function createHost(
  cluster: aws.ecs.Cluster,
  network: ReturnType<typeof createNetwork>
) {
  const { role, profile } = instanceProfile("ecs-host")
  const agent = new aws.iam.RolePolicyAttachment("agent", {
    role: role.name,
    policyArn:
      "arn:aws:iam::aws:policy/service-role/AmazonEC2ContainerServiceforEC2Role",
  })
  const metrics = new aws.iam.RolePolicy("host-metrics", {
    role: role.name,
    policy: JSON.stringify({
      Version: "2012-10-17",
      Statement: [
        {
          Effect: "Allow",
          Action: "cloudwatch:PutMetricData",
          Resource: "*",
          Condition: {
            StringEquals: { "cloudwatch:namespace": "Trading/EC2" },
          },
        },
      ],
    }),
  })
  const agentConfig = readFileSync(
    new URL("../deploy/aws/cloudwatch-agent.json", import.meta.url),
    "utf8"
  )
  const ami = aws.ssm.getParameterOutput({
    name: "/aws/service/ecs/optimized-ami/amazon-linux-2023/arm64/recommended/image_id",
    withDecryption: false,
  })
  return new aws.ec2.Instance(
    "ecs-host",
    {
      instanceType: "t4g.small",
      ami: ami.insecureValue,
      subnetId: network.subnetId,
      privateIp: network.appIp,
      vpcSecurityGroupIds: [network.groupId],
      iamInstanceProfile: profile.name,
      associatePublicIpAddress: true,
      creditSpecification: { cpuCredits: "standard" },
      metadataOptions: { httpTokens: "required", httpPutResponseHopLimit: 1 },
      rootBlockDevice: { encrypted: true, volumeType: "gp3", volumeSize: 30 },
      tags: { Name: cluster.name },
      userData: pulumi.interpolate`#!/bin/bash
set -eu
cat >> /etc/ecs/ecs.config <<'ECS'
ECS_CLUSTER=${cluster.name}
ECS_RESERVED_MEMORY=384
ECS_ENABLE_AWSLOGS_EXECUTIONROLE_OVERRIDE=true
ECS
# Docker를 다시 시작해도 컨테이너가 호스트 IAM 자격 증명을 읽을 수 없도록 한다.
mkdir -p /etc/systemd/system/docker.service.d
cat >/etc/systemd/system/docker.service.d/block-imds.conf <<'UNIT'
[Service]
ExecStartPost=/bin/sh -ec 'iptables -C DOCKER-USER -d 169.254.169.254/32 -j DROP || iptables -I DOCKER-USER 1 -d 169.254.169.254/32 -j DROP'
UNIT
systemctl daemon-reload
if systemctl is-active --quiet docker; then
  iptables -C DOCKER-USER -d 169.254.169.254/32 -j DROP || iptables -I DOCKER-USER 1 -d 169.254.169.254/32 -j DROP
fi
# Docker와 ECS는 cloud-init이 끝난 뒤 시작한다.
systemctl enable --now --no-block ecs.service
dnf install -y amazon-cloudwatch-agent
cat > /opt/aws/amazon-cloudwatch-agent/etc/${pulumi.getProject()}.json <<'AGENT'
${agentConfig}
AGENT
/opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl -a fetch-config -m ec2 -s -c file:/opt/aws/amazon-cloudwatch-agent/etc/${pulumi.getProject()}.json
`,
    },
    {
      dependsOn: [agent, metrics, network.routing],
      // 권장 AMI 갱신만으로 운영 중인 한 대가 교체되는 일을 막는다.
      ignoreChanges: ["ami"],
      protect: true,
    }
  )
}
