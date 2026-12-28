import assert from "node:assert/strict"
import { test } from "node:test"
import { infrastructureRevision } from "../pulumi/revision.ts"
import { prepare, initialize } from "./stack.ts"

const commit = "c".repeat(40)
const digest = "sha256:" + "a".repeat(64)

const repositories = { front: "front", back: "back" }
const images = {
  frontImage: "front@" + digest,
  backImage: "back@" + digest,
  commit,
}

function setup(t) {
  const before = { ...process.env }
  t.after(() => {
    process.env = before
  })
  Object.assign(process.env, {
    PUBLIC_SUBNET_ID: "subnet-test",
    APP_ORIGIN: "https://app.example.org",
    GITHUB_REPOSITORY: "example/demo",
    CLOUDFLARE_ZONE_ID: "test-zone",
    APP_SUBNET_CIDR: "192.0.2.0/24",
    APP_PRIVATE_IP: "192.0.2.35",
    FRONT_IMAGE: "",
    BACK_IMAGE: "",
    GITHUB_SHA: commit,
  })
  const config = {}
  const stack = {
    workspace: { projectSettings: async () => ({ name: "trading" }) },
    info: async () => stack.last,
    outputs: async () => stack.outputsFromLastRun ?? {},
    refreshConfig: async () => config,
    setAllConfig: async (values) => {
      for (const [key, value] of Object.entries(values))
        config["trading:" + key] = value
    },
    up: t.mock.fn(async ({ refresh, suppressOutputs }) => {
      assert.equal(refresh, true)
      assert.equal(suppressOutputs, true)
      stack.last = { kind: "update", result: "succeeded", config }
      const github = config["trading:initialCommit"]
        ? { build: "build", deploy: "deploy", releaseParameter: "/release" }
        : { build: "build" }
      stack.outputsFromLastRun = {
        github: { value: { ...github, repositories } },
        revision: { value: infrastructureRevision() },
      }
      return { outputs: stack.outputsFromLastRun }
    }),
  }
  return stack
}

test("저장소와 권한을 먼저 만들고 최초 빌드 후에만 서비스를 생성한다", async (t) => {
  const stack = setup(t)
  process.env.FRONT_IMAGE = images.frontImage
  process.env.BACK_IMAGE = images.backImage
  assert.deepEqual(await prepare(stack), {
    buildRole: "build",
    repositories,
    requiresInitialization: true,
  })
  const ready = await initialize(images, stack)
  assert.equal(ready.requiresInitialization, false)
  assert.equal(ready.deployRole, "deploy")
  await assert.rejects(initialize(images, stack), /already provisioned/)
  assert.equal(stack.last.config["trading:initialCommit"].value, commit)
  assert.equal(stack.last.config["trading:frontDigest"].value, digest)
  assert.equal(stack.last.config["trading:backDigest"].value, digest)

  process.env.FRONT_IMAGE = process.env.BACK_IMAGE = ""
  process.env.GITHUB_SHA = "a".repeat(40)
  assert.deepEqual(await prepare(stack), ready)
  assert.equal(stack.up.mock.callCount(), 2)
  stack.outputsFromLastRun.revision.value = "older"
  await prepare(stack)
  assert.equal(stack.up.mock.callCount(), 3)
  assert.equal(stack.last.config["trading:initialCommit"].value, commit)
})

test("한쪽 이미지가 빠지면 초기 구성을 적용하지 않는다", async (t) => {
  const stack = setup(t)
  await prepare(stack)
  await assert.rejects(initialize({ ...images, backImage: "" }, stack), /match/)
  await assert.rejects(
    initialize({ ...images, frontImage: "invalid" }, stack),
    /match/
  )
  assert.equal(stack.up.mock.callCount(), 1)
})

test("이전 인프라 적용이 실패했다면 같은 코드여도 재시도하고 실패를 전달한다", async (t) => {
  const stack = setup(t)
  await prepare(stack)
  stack.last.result = "failed"
  stack.up.mock.mockImplementation(async () => {
    throw new Error("Access denied")
  })
  await assert.rejects(prepare(stack), /Access denied/)
})

test("코드가 같아도 배포 환경의 네트워크 설정이 바뀌면 다시 적용한다", async (t) => {
  const stack = setup(t)
  await prepare(stack)
  assert.equal(stack.last.config["trading:domain"].value, "app.example.org")
  assert.equal(stack.last.config["trading:zoneId"].value, "test-zone")
  assert.equal(stack.last.config["trading:repository"].value, "example/demo")
  process.env.APP_PRIVATE_IP = "192.0.2.36"
  await prepare(stack)
  assert.equal(stack.up.mock.callCount(), 2)
  assert.equal(stack.last.config["trading:appPrivateIp"].value, "192.0.2.36")
})

test("빌드 환경이 준비되기 전에 서비스 생성을 거부한다", async (t) => {
  const stack = setup(t)
  await assert.rejects(
    initialize(images, stack),
    /Prepare the deployment first/
  )
  assert.equal(stack.up.mock.callCount(), 0)
})
