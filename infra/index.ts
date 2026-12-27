import aws from "@pulumi/aws"
import pulumi from "@pulumi/pulumi"
import { configureDns } from "./dns.ts"
import { githubRoles } from "./github.ts"
import { createHost } from "./host.ts"
import { createNetwork } from "./network.ts"
import { infrastructureRevision } from "./revision.ts"
import { createServices } from "./services.ts"

const config = new pulumi.Config()
const domain = config.require("domain", {
  pattern: /^[a-z0-9-]+(\.[a-z0-9-]+)+$/,
})
const project = pulumi.getProject()
const stack = pulumi.getStack()
const name = `${project}-${stack}`
const digest = { pattern: /^sha256:[a-f0-9]{64}$/ }
const frontDigest = config.get("frontDigest", digest)
const backDigest = config.get("backDigest", digest)
const dnsMode = config.get("dnsMode")

if (aws.config.requireRegion() !== "ap-northeast-2") {
  throw new Error("운영 서버는 서울 리전에만 생성합니다.")
}
if ((!frontDigest || !backDigest) && (frontDigest || backDigest || dnsMode)) {
  throw new Error("서비스 배포에는 frontDigest와 backDigest가 모두 필요합니다.")
}

// 첫 빌드에 필요한 저장소와 권한은 앱 이미지 없이도 생성한다.
const front = new aws.ecr.Repository(
  "front",
  {
    name: `${project}-front`,
    imageTagMutability: "IMMUTABLE",
  },
  { protect: true }
)
const back = aws.ecr.getRepositoryOutput({ name: `${project}-back` })
const repositories = {
  front: front.repositoryUrl,
  back: back.repositoryUrl,
}

export const revision = infrastructureRevision()
let roles: ReturnType<typeof githubRoles>
export let edgeIp: pulumi.Output<string> | undefined
if (frontDigest && backDigest) {
  const cluster = new aws.ecs.Cluster("cluster", { name })
  const namespace = new aws.servicediscovery.HttpNamespace("services", { name })
  const network = createNetwork(config, domain)
  const host = createHost(cluster, network)
  const services = createServices({
    cluster,
    namespace,
    host,
    domain,
    initialCommit: config.require("initialCommit", {
      pattern: /^[a-f0-9]{40}$/,
    }),
    frontImage: pulumi.interpolate`${front.repositoryUrl}@${frontDigest}`,
    backImage: pulumi.interpolate`${back.repositoryUrl}@${backDigest}`,
  })

  edgeIp = network.address.publicIp
  const ready = [network.proxy, services.ingress]
  const records = dnsMode
    ? await configureDns(domain, config, edgeIp, ready)
    : []
  const release = new aws.ssm.Parameter(
    "release",
    {
      name: `/${project}/${stack}/ecs/release`,
      type: "String",
      insecureValue: pulumi.jsonStringify({
        revision,
        cluster: cluster.name,
        host: host.id,
        front: services.front.arn,
        back: services.back.arn,
      }),
    },
    { dependsOn: [...ready, ...records] }
  )
  roles = githubRoles({ host, services, release })
} else {
  roles = githubRoles()
}
export const github = { ...roles, repositories }
