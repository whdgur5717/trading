import { readFileSync } from "node:fs"
import { isIPv4 } from "node:net"
import aws from "@pulumi/aws"
import pulumi from "@pulumi/pulumi"
import { instanceProfile } from "./instance-profile.ts"

export function createNetwork(config: pulumi.Config, domain: string) {
  const appIp = config.require("appPrivateIp")
  if (!isIPv4(appIp)) throw new Error("Invalid appPrivateIp")
  const subnet = aws.ec2.getSubnetOutput({
    id: config.require("publicSubnetId"),
  })
  const vpcId = subnet.vpcId
  const internetGateway = aws.ec2.getInternetGatewayOutput({
    filters: [{ name: "attachment.vpc-id", values: [vpcId] }],
  })
  const appSubnet = new aws.ec2.Subnet("apps", {
    vpcId,
    availabilityZone: subnet.availabilityZone,
    cidrBlock: config.require("appSubnetCidr"),
    mapPublicIpOnLaunch: false,
  })
  const edge = new aws.ec2.SecurityGroup("edge", {
    vpcId,
    ingress: [
      {
        protocol: "tcp",
        fromPort: 443,
        toPort: 443,
        cidrBlocks: ["0.0.0.0/0"],
      },
    ],
    egress: [
      // Caddy 설치, 인증서 발급·갱신, SSM 연결
      {
        protocol: "tcp",
        fromPort: 443,
        toPort: 443,
        cidrBlocks: ["0.0.0.0/0"],
      },
      {
        protocol: "tcp",
        fromPort: 8080,
        toPort: 8080,
        cidrBlocks: [`${appIp}/32`],
      },
    ],
  })
  const serviceConnectPorts = {
    protocol: "tcp",
    fromPort: 32768,
    toPort: 65535,
    self: true,
  }
  const apps = new aws.ec2.SecurityGroup("ecs-host", {
    vpcId,
    ingress: [
      {
        protocol: "tcp",
        fromPort: 8080,
        toPort: 8080,
        securityGroups: [edge.id],
      },
      serviceConnectPorts,
    ],
    egress: [
      // AWS·공공데이터포털·DART(443), 한국투자증권 REST(9443)·시세 WebSocket(21000)
      ...[443, 9443, 21000].map((port) => ({
        protocol: "tcp",
        fromPort: port,
        toPort: port,
        cidrBlocks: ["0.0.0.0/0"],
      })),
      serviceConnectPorts,
    ],
  })

  const nic = new aws.ec2.NetworkInterface("edge", {
    subnetId: subnet.id,
    securityGroups: [edge.id],
  })
  const address = new aws.ec2.Eip(
    "edge-ip",
    {
      domain: "vpc",
      networkInterface: nic.id,
    },
    { protect: true }
  )

  const { profile } = instanceProfile("edge")
  const ami = aws.ssm.getParameterOutput({
    name: "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64",
    withDecryption: false,
  })
  const caddyfile = readFileSync(
    new URL("./Caddyfile", import.meta.url),
    "utf8"
  )
  const script = readFileSync(new URL("./edge.sh", import.meta.url), "utf8")
  const proxy = new aws.ec2.Instance(
    "edge",
    {
      ami: ami.insecureValue,
      instanceType: "t4g.nano",
      creditSpecification: { cpuCredits: "standard" },
      primaryNetworkInterface: { networkInterfaceId: nic.id },
      iamInstanceProfile: profile.name,
      metadataOptions: { httpTokens: "required", httpPutResponseHopLimit: 1 },
      rootBlockDevice: { encrypted: true, volumeType: "gp3", volumeSize: 8 },
      tags: { Name: `${pulumi.getProject()}-${pulumi.getStack()}-edge` },
      userData: `#!/bin/bash
set -eu
SITE=${domain}
APP_IP=${appIp}
cat >/etc/Caddyfile <<'CADDY'
${caddyfile}
CADDY
${script}`,
      userDataReplaceOnChange: true,
    },
    { dependsOn: [address], ignoreChanges: ["ami"], protect: true }
  )

  const routes = new aws.ec2.RouteTable("apps", {
    vpcId,
    routes: [{ cidrBlock: "0.0.0.0/0", gatewayId: internetGateway.id }],
  })
  const routing = new aws.ec2.RouteTableAssociation("apps", {
    routeTableId: routes.id,
    subnetId: appSubnet.id,
  })
  return {
    address,
    proxy,
    routing,
    subnetId: appSubnet.id,
    appIp,
    groupId: apps.id,
  }
}
