import assert from "node:assert/strict"
import { appendFileSync } from "node:fs"
import { LocalWorkspace, type Stack } from "@pulumi/pulumi/automation/index.js"
import { infrastructureRevision } from "../revision.ts"

export async function applyInfrastructure(stack: Stack) {
  const {
    APP_ORIGIN,
    CLOUDFLARE_ZONE_ID,
    GITHUB_REPOSITORY,
    PUBLIC_SUBNET_ID,
    APP_SUBNET_CIDR,
    APP_PRIVATE_IP,
    FRONT_IMAGE,
    BACK_IMAGE,
    GITHUB_SHA,
  } = process.env
  assert(APP_ORIGIN && GITHUB_REPOSITORY, "Missing app origin or repository")
  assert(CLOUDFLARE_ZONE_ID, "Missing Cloudflare zone ID")
  assert(
    PUBLIC_SUBNET_ID && APP_SUBNET_CIDR && APP_PRIVATE_IP,
    "Missing network configuration"
  )
  const origin = new URL(APP_ORIGIN)
  assert.equal(origin.protocol, "https:")
  const settings = {
    domain: { value: origin.hostname },
    zoneId: { value: CLOUDFLARE_ZONE_ID },
    repository: { value: GITHUB_REPOSITORY },
    publicSubnetId: { value: PUBLIC_SUBNET_ID },
    appSubnetCidr: { value: APP_SUBNET_CIDR },
    appPrivateIp: { value: APP_PRIVATE_IP },
  }
  const { name: project } = await stack.workspace.projectSettings()
  const last = await stack.info(false)
  const { github, revision } = await stack.outputs()
  const initialize = Boolean(FRONT_IMAGE || BACK_IMAGE)

  if (
    !initialize &&
    last?.kind === "update" &&
    last.result === "succeeded" &&
    revision?.value === infrastructureRevision() &&
    Object.entries(settings).every(
      ([key, { value }]) => last.config[`${project}:${key}`]?.value === value
    )
  ) {
    return github.value
  }

  // 새 러너에서도 최초 이미지와 DNS 설정을 이전 배포에서 복원한다.
  const config = last ? await stack.refreshConfig() : {}
  if (github?.value.deploy) {
    assert(!initialize, "The services are already provisioned")
    assert(
      config[`${project}:initialCommit`] &&
        config[`${project}:frontDigest`] &&
        config[`${project}:backDigest`],
      "Missing initial release configuration"
    )
  }
  await stack.setAllConfig(settings)
  if (initialize) {
    assert(FRONT_IMAGE && BACK_IMAGE && GITHUB_SHA)
    assert.match(FRONT_IMAGE, /@sha256:[a-f0-9]{64}$/)
    assert.match(BACK_IMAGE, /@sha256:[a-f0-9]{64}$/)
    await stack.setAllConfig({
      initialCommit: { value: GITHUB_SHA },
      frontDigest: { value: FRONT_IMAGE.split("@")[1] },
      backDigest: { value: BACK_IMAGE.split("@")[1] },
    })
  }

  const { outputs } = await stack.up({ refresh: true, suppressOutputs: true })
  return outputs.github.value
}

if (import.meta.main) {
  assert(
    process.env.PULUMI_CONFIG_PASSPHRASE,
    "PULUMI_CONFIG_PASSPHRASE is required"
  )
  const stack = await LocalWorkspace.createOrSelectStack({
    stackName: "prod",
    workDir: "infra",
  })
  const github = await applyInfrastructure(stack)
  appendFileSync(
    process.env.GITHUB_OUTPUT!,
    `github=${JSON.stringify(github)}\n`
  )
}
