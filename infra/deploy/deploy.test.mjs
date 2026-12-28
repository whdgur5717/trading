import timers from "node:timers/promises"
import assert from "node:assert/strict"
import { test } from "node:test"
import { CloudWatch } from "@aws-sdk/client-cloudwatch"
import { infrastructureRevision } from "../pulumi/revision.ts"
import { deploy, verifyInitial } from "./deploy.ts"
import { ecs, production, ssm } from "./production.ts"

const old = { front: "f1", back: "b1", slot: "back-a" }
const next = { front: "v2", back: "v2", slot: "back-b" }

function release(
  t,
  { front = true, back = true, failure, baseline = old } = {}
) {
  const image = "repo@sha256:" + "b".repeat(64)
  const before = { ...process.env }
  process.env.RELEASE_PARAMETER = "/release"
  const release = {
    planned: {
      live: baseline,
      builds: [front && "front", back && "back"].filter(Boolean),
    },
    frontImage: front ? image : "",
    backImage: back ? image : "",
    commit: "v2",
    runId: "test-run",
  }
  t.after(() => {
    process.env = before
  })
  t.mock.method(timers, "setTimeout", async () => {})
  const events = []
  const config = {
    front: "front",
    back: "back",
    cluster: "apps",
    revision: infrastructureRevision(),
  }
  t.mock.method(ssm, "getParameter", async () => ({
    Parameter: { Value: JSON.stringify(config) },
  }))
  t.mock.method(ssm, "putParameter", async (input) => {
    assert.equal(input.Overwrite, false)
    if (failure === "locked") throw new Error("Existing release")
    events.push("lock")
  })
  t.mock.method(ssm, "deleteParameter", async () => events.push("unlock"))
  t.mock.method(CloudWatch.prototype, "describeAlarms", async () => ({
    MetricAlarms: [
      { AlarmName: "5xx", StateValue: failure === "alarm" ? "ALARM" : "OK" },
    ],
  }))
  const counts = { front: 1, "back-a": 0, "back-b": 0, [baseline.slot]: 1 }
  let current
  let decision
  t.mock.method(ecs, "send", async ({ constructor, input }) => {
    switch (constructor.name) {
      case "DescribeServicesCommand":
        return {
          services: input.services.map((name) => ({
            serviceName: name,
            status: "ACTIVE",
            clusterArn: "apps",
            taskDefinition: name === "front" ? "front" : "back",
            pendingCount: 0,
            runningCount: counts[name],
            desiredCount: counts[name],
            deployments: [{}],
            deploymentConfiguration: {
              alarms: { alarmNames: ["5xx"] },
            },
          })),
        }
      case "DescribeTaskDefinitionCommand": {
        const name = input.taskDefinition
        return {
          taskDefinition: {
            family: name,
            taskDefinitionArn: name,
            cpu: "400",
            memory: "360",
            containerDefinitions: [
              {
                name,
                environment: [
                  {
                    name: "API_BASE_URL",
                    value: `http://${baseline.slot}:4000`,
                  },
                  { name: "RELEASE_ID", value: baseline[name] },
                ],
              },
            ],
          },
        }
      }
      case "RegisterTaskDefinitionCommand": {
        const container = input.containerDefinitions[0]
        const env = Object.fromEntries(
          container.environment.map(({ name, value }) => [name, value])
        )
        assert.equal(env.RELEASE_ID, "v2")
        assert.equal(env.RELEASE_TEMPLATE, input.family)
        assert.equal(container.image, image)
        if (input.family === "front")
          events.push("api " + new URL(env.API_BASE_URL).hostname)
        return {
          taskDefinition: { ...input, taskDefinitionArn: input.family + "-v2" },
        }
      }
      case "ListContainerInstancesCommand":
        return { containerInstanceArns: ["host"] }
      case "DescribeContainerInstancesCommand":
        return {
          containerInstances: [
            {
              agentConnected: true,
              remainingResources: [
                {
                  name: "CPU",
                  integerValue: failure === "capacity" ? 600 : 900,
                },
                { name: "MEMORY", integerValue: 800 },
              ],
            },
          ],
        }
      case "UpdateServiceCommand":
        if (input.taskDefinition) {
          assert.deepEqual(input.deploymentConfiguration.lifecycleHooks, [
            {
              targetType: "PAUSE",
              lifecycleStages: ["PRE_PRODUCTION_TRAFFIC_SHIFT"],
              timeoutConfiguration: { timeoutInMinutes: 5, action: "ROLLBACK" },
            },
          ])
        }
        counts[input.service] = input.desiredCount
        current = input
        decision = undefined
        events.push((input.desiredCount ? "start " : "stop ") + input.service)
        return {}
      case "ListServiceDeploymentsCommand":
        return {
          serviceDeployments: [
            { serviceDeploymentArn: "stale", targetServiceRevisionArn: "old" },
            { serviceDeploymentArn: "run", targetServiceRevisionArn: "new" },
          ],
        }
      case "DescribeServiceRevisionsCommand":
        return {
          serviceRevisions: [
            { serviceRevisionArn: "old", taskDefinition: "obsolete" },
            {
              serviceRevisionArn: "new",
              taskDefinition: current.taskDefinition,
            },
          ],
        }
      case "DescribeServiceDeploymentsCommand": {
        assert.deepEqual(input.serviceDeploymentArns, ["run"])
        let status = "IN_PROGRESS"
        if (decision) {
          status =
            decision === "ROLLBACK" ? "ROLLBACK_SUCCESSFUL" : "SUCCESSFUL"
          if (
            current.service === "front" &&
            failure === "unreachable" &&
            decision === "CONTINUE"
          ) {
            events.push("bake")
            return {
              serviceDeployments: [
                {
                  serviceDeploymentArn: "run",
                  status: "IN_PROGRESS",
                  lifecycleStage: "BAKE_TIME",
                },
              ],
            }
          }
          if (current.service === "front" && failure === "bake")
            status = "ROLLBACK_SUCCESSFUL"
          if (current.service === "front" && failure === "rollback")
            status = "ROLLBACK_FAILED"
        }
        events.push(status)
        return {
          serviceDeployments: [
            {
              serviceDeploymentArn: "run",
              status,
              lifecycleHookDetails: [
                {
                  hookId: "gate",
                  targetType: "PAUSE",
                  status: "AWAITING_ACTION",
                },
              ],
            },
          ],
        }
      }
      case "StopServiceDeploymentCommand":
        assert.equal(input.serviceDeploymentArn, "run")
        decision = input.stopType
        events.push("stop deployment")
        return {}
      case "ContinueServiceDeploymentCommand":
        assert.equal(input.hookId, "gate")
        decision = input.action
        events.push(decision)
        return {}
      default:
        throw new Error(constructor.name)
    }
  })
  const route = {
    forward: () => () => {},
    verifyRoute: async (version) => {
      if (failure === "unreachable" && version.slot === "back-b")
        throw new Error("Backend unreachable")
      if (failure === "route" && current?.service === "front")
        throw new Error("Wrong version")
      events.push(`live ${version.front} ${version.back} ${version.slot}`)
    },
    testPreview: async (version, preview) => {
      events.push(
        `test ${preview ?? "live"} ${version.front} ${version.back} ${version.slot}`
      )
      if (failure === "test") throw new Error("Smoke test failed")
    },
  }
  const run = () => deploy(release, route)
  return { run, events, route, release }
}

test("최초 생성된 두 앱을 다시 배포하지 않고 운영 경로를 검사한다", async (t) => {
  const { route, events } = release(t, {
    baseline: { ...next, slot: "back-a" },
  })
  await verifyInitial("v2", route)
  assert.deepEqual(events, ["test live v2 v2 back-a"])
})

test("태스크 설정이 달라진 앱만 새 기준으로 배포한다", async (t) => {
  release(t)
  assert.deepEqual((await production()).templateChanged, {
    front: false,
    back: false,
  })
  t.mock.method(ecs, "describeTaskDefinition", async ({ taskDefinition }) => ({
    taskDefinition: {
      taskDefinitionArn: taskDefinition + "-v2",
      containerDefinitions: [
        {
          environment: [
            { name: "RELEASE_ID", value: "v2" },
            { name: "API_BASE_URL", value: "http://back-a:4000" },
            {
              name: "RELEASE_TEMPLATE",
              value: taskDefinition === "front" ? "old-front" : "back",
            },
          ],
        },
      ],
    },
  }))
  assert.deepEqual((await production()).templateChanged, {
    front: true,
    back: false,
  })
})

test("프론트만 교체하면 실행 중인 백엔드 주소를 유지한다", async (t) => {
  const { run, events } = release(t, {
    back: false,
    baseline: { ...old, slot: "back-b" },
  })
  await run()
  assert.deepEqual(events, [
    "live f1 b1 back-b",
    "api back-b",
    "lock",
    "start front",
    "IN_PROGRESS",
    "test front v2 b1 back-b",
    "CONTINUE",
    "SUCCESSFUL",
    "live v2 b1 back-b",
    "unlock",
  ])
})
test("백엔드만 교체하면 프론트를 그대로 두고 같은 주소의 새 버전을 검사한다", async (t) => {
  const { run, events } = release(t, { front: false })
  await run()
  assert.deepEqual(events, [
    "live f1 b1 back-a",
    "lock",
    "start back-a",
    "IN_PROGRESS",
    "test back f1 v2 back-a",
    "CONTINUE",
    "SUCCESSFUL",
    "live f1 v2 back-a",
    "unlock",
  ])
})
test("공동 배포에서 새 조합을 한 번 검사하고 운영 응답까지 확인한 뒤 기존 백엔드를 끈다", async (t) => {
  const { run, events } = release(t)
  await run()
  assert.deepEqual(events, [
    "live f1 b1 back-a",
    "api back-b",
    "lock",
    "start back-b",
    "IN_PROGRESS",
    "live f1 b1 back-a",
    "CONTINUE",
    "SUCCESSFUL",
    "start front",
    "IN_PROGRESS",
    "test front v2 v2 back-b",
    "CONTINUE",
    "SUCCESSFUL",
    "live v2 v2 back-b",
    "stop back-a",
    "unlock",
  ])
})
for (const [failure, description] of [
  ["test", "전환 전 검사"],
  ["bake", "전환 후 감시"],
]) {
  test(
    description + " 실패 시 이전 조합을 확인하고 예비 백엔드만 끈다",
    async (t) => {
      const { run, events } = release(t, { failure })
      await assert.rejects(run, /Previous versions verified/)
      assert.deepEqual(events.slice(-5), [
        failure === "test" ? "ROLLBACK" : "CONTINUE",
        "ROLLBACK_SUCCESSFUL",
        "live f1 b1 back-a",
        "stop back-b",
        "unlock",
      ])
    }
  )
}
for (const failure of ["rollback", "route"]) {
  test(`복구 또는 운영 버전 확인 실패 시 두 경로와 배포 잠금을 유지한다 (${failure})`, async (t) => {
    const { run, events } = release(t, { failure })
    await assert.rejects(run, /ROLLBACK_FAILED|Wrong version/)
    assert(events.includes("lock"))
    assert(!events.some((e) => e.startsWith("stop ") || e === "unlock"))
  })
}
for (const failure of ["capacity", "locked", "alarm"]) {
  test(`용량 부족, 미확인 배포, 기존 경보가 있으면 전환을 시작하지 않는다 (${failure})`, async (t) => {
    const { run, events } = release(t, { failure, baseline: next })
    await assert.rejects(run, /need 800|Existing release|5xx/)
    assert(!events.some((e) => e.startsWith("start ")))
  })
}

test("전환 후 백엔드에 연결할 수 없으면 진행 중인 배포를 되돌린다", async (t) => {
  const { run, events } = release(t, { failure: "unreachable" })
  await assert.rejects(run, /Previous versions verified/)
  assert.deepEqual(events.slice(-6), [
    "bake",
    "stop deployment",
    "ROLLBACK_SUCCESSFUL",
    "live f1 b1 back-a",
    "stop back-b",
    "unlock",
  ])
})
test("공동 배포에서 빌드 결과가 누락되면 한쪽만 전환하지 않는다", async (t) => {
  const { run, events, release: input } = release(t)
  input.backImage = ""
  await assert.rejects(run, /Back image does not match plan/)
  assert.deepEqual(events, [])
})

test("운영 버전 정보가 누락된 교체 요청을 최초 배포로 처리하지 않는다", async (t) => {
  const { run, events, release: input } = release(t)
  delete input.planned.live
  await assert.rejects(run, /Missing production baseline/)
  assert.deepEqual(events, [])
})
