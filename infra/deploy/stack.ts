import assert from "node:assert/strict"
import {
  LocalWorkspace,
  type ConfigMap,
  type Stack,
} from "@pulumi/pulumi/automation/index.js"
import { infrastructureRevision } from "../pulumi/revision.ts"

function readConfig() {
  const {
    APP_ORIGIN,
    CLOUDFLARE_ZONE_ID,
    GITHUB_REPOSITORY,
    PUBLIC_SUBNET_ID,
    APP_SUBNET_CIDR,
    APP_PRIVATE_IP,
  } = process.env
  assert(APP_ORIGIN && GITHUB_REPOSITORY, "Missing app origin or repository")
  assert(CLOUDFLARE_ZONE_ID, "Missing Cloudflare zone ID")
  assert(
    PUBLIC_SUBNET_ID && APP_SUBNET_CIDR && APP_PRIVATE_IP,
    "Missing network configuration"
  )
  const origin = new URL(APP_ORIGIN)
  assert.equal(origin.protocol, "https:")
  return {
    domain: { value: origin.hostname },
    zoneId: { value: CLOUDFLARE_ZONE_ID },
    repository: { value: GITHUB_REPOSITORY },
    publicSubnetId: { value: PUBLIC_SUBNET_ID },
    appSubnetCidr: { value: APP_SUBNET_CIDR },
    appPrivateIp: { value: APP_PRIVATE_IP },
  }
}

function productionStack() {
  assert(
    process.env.PULUMI_CONFIG_PASSPHRASE,
    "PULUMI_CONFIG_PASSPHRASE is required"
  )
  return LocalWorkspace.createOrSelectStack({
    stackName: "prod",
    workDir: "infra/pulumi",
  })
}

type StackDeployment = {
  build: string
  repositories: { front: string; back: string }
  deploy?: string
  releaseParameter?: string
}

function deploymentEnvironment(output: StackDeployment) {
  const build = { buildRole: output.build, repositories: output.repositories }
  if (!output.deploy && !output.releaseParameter) {
    return { ...build, requiresInitialization: true } as const
  }
  assert(
    output.deploy && output.releaseParameter,
    "Incomplete deployment configuration"
  )
  return {
    ...build,
    requiresInitialization: false,
    deployRole: output.deploy,
    releaseParameter: output.releaseParameter,
  } as const
}

async function apply(stack: Stack, settings: ConfigMap) {
  await stack.setAllConfig(settings)
  const { outputs } = await stack.up({ refresh: true, suppressOutputs: true })
  return deploymentEnvironment(outputs.github.value)
}

export async function prepare(stack?: Stack) {
  const settings = readConfig()
  stack ??= await productionStack()
  const { name: project } = await stack.workspace.projectSettings()
  const last = await stack.info(false)
  const { github, revision } = await stack.outputs()
  if (
    last?.kind === "update" &&
    last.result === "succeeded" &&
    revision?.value === infrastructureRevision() &&
    Object.entries(settings).every(
      ([key, { value }]) => last.config[`${project}:${key}`]?.value === value
    )
  ) {
    return deploymentEnvironment(github.value)
  }

  // 새 러너에서도 최초 이미지와 DNS 설정을 이전 배포에서 복원한다.
  const config = last ? await stack.refreshConfig() : {}
  if (github?.value.deploy) {
    assert(
      config[`${project}:initialCommit`] &&
        config[`${project}:frontDigest`] &&
        config[`${project}:backDigest`],
      "Missing initial release configuration"
    )
  }
  return apply(stack, settings)
}

export async function initialize(
  {
    frontImage,
    backImage,
    commit,
  }: { frontImage: string; backImage: string; commit: string },
  stack?: Stack
) {
  assert.match(frontImage, /@sha256:[a-f0-9]{64}$/)
  assert.match(backImage, /@sha256:[a-f0-9]{64}$/)
  assert.match(commit, /^[a-f0-9]{40}$/)
  stack ??= await productionStack()
  const { github } = await stack.outputs()
  assert(github?.value.build, "Prepare the deployment first")
  assert(!github.value.deploy, "The services are already provisioned")
  await stack.refreshConfig()
  const environment = await apply(stack, {
    ...readConfig(),
    initialCommit: { value: commit },
    frontDigest: { value: frontImage.split("@")[1] },
    backDigest: { value: backImage.split("@")[1] },
  })
  assert(!environment.requiresInitialization, "Services were not provisioned")
  return environment
}
