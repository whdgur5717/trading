import assert from "node:assert/strict"
import timers from "node:timers/promises"
import { CloudWatch } from "@aws-sdk/client-cloudwatch"
import type { Service, TaskDefinition } from "@aws-sdk/client-ecs"
import { definition, ecs, type Slot } from "./production.ts"

export async function register(
  template: string,
  image: string,
  commit: string,
  slot?: Slot
) {
  assert.match(image, /@sha256:[a-f0-9]{64}$/)
  const task = await definition(template)
  const container = task.containerDefinitions![0]
  container.image = image
  const env = container.environment!
  env.find((v) => v.name === "RELEASE_ID")!.value = commit
  env.push({ name: "RELEASE_TEMPLATE", value: template })
  if (slot)
    env.find((v) => v.name === "API_BASE_URL")!.value = `http://${slot}:4000`
  const { taskDefinition } = await ecs.registerTaskDefinition({
    family: task.family,
    executionRoleArn: task.executionRoleArn,
    requiresCompatibilities: task.requiresCompatibilities,
    networkMode: task.networkMode,
    runtimePlatform: task.runtimePlatform,
    cpu: task.cpu,
    memory: task.memory,
    containerDefinitions: [container],
  })
  assert(taskDefinition?.taskDefinitionArn)
  return taskDefinition
}

export async function checkCapacity(cluster: string, tasks: TaskDefinition[]) {
  const { containerInstanceArns } = await ecs.listContainerInstances({
    cluster,
    status: "ACTIVE",
  })
  assert.equal(
    containerInstanceArns?.length,
    1,
    "Expected one application host"
  )
  const { containerInstances } = await ecs.describeContainerInstances({
    cluster,
    containerInstances: containerInstanceArns!,
  })
  const host = containerInstances?.[0]
  assert(host?.agentConnected, "ECS agent disconnected")
  for (const key of ["cpu", "memory"] as const) {
    const remaining = host.remainingResources?.find(
      (r) => r.name === key.toUpperCase()
    )?.integerValue
    const needed = tasks.reduce((sum, task) => sum + Number(task[key]), 0)
    assert(
      remaining !== undefined && remaining >= needed,
      `${key}: need ${needed}, available ${remaining}`
    )
  }
}

export async function checkAlarms(service: Service) {
  const names = service.deploymentConfiguration?.alarms?.alarmNames
  assert(names?.length, "No rollback alarms configured")
  const { MetricAlarms } = await new CloudWatch().describeAlarms({
    AlarmNames: names,
  })
  for (const name of names) {
    const alarm = MetricAlarms?.find((a) => a.AlarmName === name)
    assert.equal(alarm?.StateValue, "OK", name)
  }
}

// 서비스가 다시 안정화되어도 이전 버전으로 롤백됐을 수 있다.
// 이번에 등록한 태스크 정의에 해당하는 배포만 승인하고 끝까지 추적한다.
async function deploymentArn(cluster: string, service: string, target: string) {
  for (let i = 0; i < 30; i++) {
    const { serviceDeployments } = await ecs.listServiceDeployments({
      cluster,
      service,
      maxResults: 10,
    })
    const revisions = serviceDeployments
      ?.map((d) => d.targetServiceRevisionArn!)
      .filter(Boolean)
    if (revisions?.length) {
      const { serviceRevisions } = await ecs.describeServiceRevisions({
        serviceRevisionArns: revisions,
      })
      const revision = serviceRevisions?.find(
        (r) => r.taskDefinition === target
      )
      const entry = serviceDeployments?.find(
        (d) => d.targetServiceRevisionArn === revision?.serviceRevisionArn
      )
      if (revision && entry?.serviceDeploymentArn)
        return entry.serviceDeploymentArn
    }
    await timers.setTimeout(2000)
  }
  throw new Error(`No matching deployment for ${service}`)
}

export async function deployService(
  service: Service,
  task: TaskDefinition,
  test: () => Promise<void>,
  monitor?: () => Promise<void>
) {
  const cluster = service.clusterArn!
  const name = service.serviceName!
  const target = task.taskDefinitionArn!
  await ecs.updateService({
    cluster,
    service: name,
    taskDefinition: target,
    desiredCount: 1,
    deploymentConfiguration: {
      lifecycleHooks: [
        {
          targetType: "PAUSE",
          lifecycleStages: ["PRE_PRODUCTION_TRAFFIC_SHIFT"],
          timeoutConfiguration: { timeoutInMinutes: 5, action: "ROLLBACK" },
        },
      ],
    },
  })
  const arn = await deploymentArn(cluster, name, target)
  let decision: "CONTINUE" | "ROLLBACK" | undefined
  let stage
  const until = Date.now() + 24 * 60_000
  while (Date.now() < until) {
    const result = await ecs.describeServiceDeployments({
      serviceDeploymentArns: [arn],
    })
    const current = result.serviceDeployments?.[0]
    assert(
      current?.serviceDeploymentArn === arn,
      "Deployment no longer available"
    )
    const state = `${current.status} ${current.lifecycleStage}`
    if (state !== stage) console.log(name, state)
    stage = state
    switch (current.status) {
      case "SUCCESSFUL":
        assert.equal(
          decision,
          "CONTINUE",
          "Unexpected promotion without approval"
        )
        return true
      case "ROLLBACK_SUCCESSFUL":
        return false
      case "STOPPED":
      case "ROLLBACK_FAILED":
        throw new Error(`${name}: ${state}`)
    }
    const hook = current.lifecycleHookDetails?.find(
      (h) => h.targetType === "PAUSE" && h.status === "AWAITING_ACTION"
    )
    if (!decision && current.status === "IN_PROGRESS" && hook?.hookId) {
      try {
        await test()
        decision = "CONTINUE"
      } catch (error) {
        console.error(error)
        decision = "ROLLBACK"
      }
      await ecs.continueServiceDeployment({
        serviceDeploymentArn: arn,
        hookId: hook.hookId,
        action: decision,
      })
    }
    // 프록시가 백엔드에 연결하지 못하면 애플리케이션 5xx 지표에 잡히지 않는다.
    if (
      monitor &&
      decision === "CONTINUE" &&
      current.status === "IN_PROGRESS" &&
      current.lifecycleStage === "BAKE_TIME"
    ) {
      try {
        await monitor()
      } catch (error) {
        console.error(error)
        await ecs.stopServiceDeployment({
          serviceDeploymentArn: arn,
          stopType: "ROLLBACK",
        })
        decision = "ROLLBACK"
      }
    }
    await timers.setTimeout(5000)
  }
  throw new Error(`Deployment timed out: ${name}`)
}
