import assert from "node:assert/strict"
import { waitUntilServicesStable } from "@aws-sdk/client-ecs"
import { checkAlarms, checkCapacity, deployService, register } from "./ecs.ts"
import * as route from "./preview.ts"
import { ecs, production, ssm, type Slot, type Versions } from "./production.ts"

function plan(live: Versions, commit: string, front: boolean, back: boolean) {
  assert(front || back, "No images to deploy")
  const slot: Slot =
    front && back ? (live.slot === "back-a" ? "back-b" : "back-a") : live.slot
  const target = {
    front: front ? commit : live.front,
    back: back ? commit : live.back,
    slot,
  }
  return {
    target,
    joint: front && back,
    preview: front ? "front" : "back",
  } as const
}

async function retire(cluster: string, slot: Slot) {
  await ecs.updateService({ cluster, service: slot, desiredCount: 0 })
  await waitUntilServicesStable(
    { client: ecs, maxWaitTime: 240, maxDelay: 15, minDelay: 5 },
    {
      cluster,
      services: [slot],
    }
  )
  const { services } = await ecs.describeServices({ cluster, services: [slot] })
  assert.equal(services?.[0].desiredCount, 0)
  assert.equal(services?.[0].runningCount, 0)
}

export async function verifyInitial(
  commit: string,
  { forward, testPreview } = route
) {
  const { config, live } = await production()
  assert.deepEqual(live, { front: commit, back: commit, slot: "back-a" })
  const close = forward(config.host)
  try {
    await testPreview(live)
  } finally {
    close()
  }
}

type Release = {
  frontImage?: string
  backImage?: string
  commit: string
  runId: string
  planned: { live: Versions; builds: string[] }
}

export async function deploy(
  { frontImage, backImage, commit, runId, planned }: Release,
  { forward, testPreview, verifyRoute } = route
) {
  assert(planned.live, "Missing production baseline")
  assert.equal(
    !!frontImage,
    planned.builds.includes("front"),
    "Front image does not match plan"
  )
  assert.equal(
    !!backImage,
    planned.builds.includes("back"),
    "Back image does not match plan"
  )
  const { config, service, live, spare, pending } = await production()
  assert.deepEqual(live, planned.live, "Production changed during the build")
  const { target, joint, preview } = plan(
    live,
    commit,
    !!frontImage,
    !!backImage
  )
  const { cluster } = config
  for (const name of ["front", live.slot, spare]) {
    const count = name === spare ? 0 : 1
    const app = service(name)
    assert(
      app.runningCount === count &&
        app.desiredCount === count &&
        app.pendingCount === 0,
      `${name}: unexpected task count`
    )
  }

  const close = forward(config.host)
  try {
    await verifyRoute(live)
    if (frontImage) await checkAlarms(service("front"))
    if (backImage) await checkAlarms(service(target.slot))
    const front = frontImage
      ? await register(config.front, frontImage, commit, target.slot)
      : undefined
    const back = backImage
      ? await register(config.back, backImage, commit)
      : undefined
    await checkCapacity(
      cluster,
      [front, back].filter((task) => task !== undefined)
    )

    // 작업이 끊기거나 복구를 확인하지 못하면 다음 실행이 두 경로를 덮어쓰지 못하게 한다.
    await ssm.putParameter({
      Name: pending,
      Type: "String",
      Overwrite: false,
      Value: JSON.stringify({ live, target, run: runId }),
    })

    const inspect = () => testPreview(target, preview)
    const monitor = () => verifyRoute(target)
    let promoted = true
    if (back) {
      // 공동 배포의 예비 백엔드는 사용자 트래픽이 없다. 전환 승인은 프론트에서 한 번만 검사한다.
      promoted = await deployService(
        service(target.slot),
        back,
        joint ? () => verifyRoute(live) : inspect,
        joint ? undefined : monitor
      )
    }
    if (front && promoted) {
      if (joint) await checkAlarms(service("front"))
      promoted = await deployService(service("front"), front, inspect, monitor)
    }

    const expected = promoted ? target : live
    await verifyRoute(expected)
    if (joint) await retire(cluster, promoted ? live.slot : target.slot)
    await ssm.deleteParameter({ Name: pending })
    if (!promoted)
      throw new Error("Deployment failed. Previous versions verified.")
  } finally {
    close()
  }
}
