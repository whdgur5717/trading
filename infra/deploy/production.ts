import assert from "node:assert/strict"
import { ECS, type TaskDefinition } from "@aws-sdk/client-ecs"
import { SSM } from "@aws-sdk/client-ssm"
import { infrastructureRevision } from "../pulumi/revision.ts"

export const ecs = new ECS()
export const ssm = new SSM()

export type Slot = "back-a" | "back-b"
export type Versions = { front: string; back: string; slot: Slot }

export async function definition(arn: string) {
  const { taskDefinition } = await ecs.describeTaskDefinition({
    taskDefinition: arn,
  })
  assert(taskDefinition?.containerDefinitions?.length === 1, arn)
  return taskDefinition
}

function env(task: TaskDefinition, key: string) {
  const value = task.containerDefinitions![0].environment?.find(
    (v) => v.name === key
  )?.value
  assert(value, `${task.family}: missing ${key}`)
  return value
}

export async function production() {
  const parameter = process.env.RELEASE_PARAMETER
  assert(parameter, "RELEASE_PARAMETER is required")
  const { Parameter } = await ssm.getParameter({ Name: parameter })
  const config: {
    cluster: string
    host: string
    revision: string
    front: string
    back: string
  } = JSON.parse(Parameter!.Value!)
  assert.equal(
    config.revision,
    infrastructureRevision(),
    "Apply the infrastructure revision first"
  )
  const { services } = await ecs.describeServices({
    cluster: config.cluster,
    services: ["front", "back-a", "back-b"],
  })
  const service = (name: string) => {
    const app = services?.find((s) => s.serviceName === name)
    assert(app?.taskDefinition && app.status === "ACTIVE", name)
    return app
  }
  const front = await definition(service("front").taskDefinition!)
  const slot = new URL(env(front, "API_BASE_URL")).hostname
  assert(slot === "back-a" || slot === "back-b")
  const back = await definition(service(slot).taskDefinition!)
  const live: Versions = {
    front: env(front, "RELEASE_ID"),
    back: env(back, "RELEASE_ID"),
    slot,
  }
  // 최초 태스크는 Pulumi가 생성하고 이후 리비전에는 원본 ARN을 기록한다.
  function template(task: TaskDefinition) {
    return (
      task.containerDefinitions![0].environment?.find(
        (e) => e.name === "RELEASE_TEMPLATE"
      )?.value ?? task.taskDefinitionArn
    )
  }
  const templateChanged = {
    front: template(front) !== config.front,
    back: template(back) !== config.back,
  }
  const spare = slot === "back-a" ? "back-b" : "back-a"
  return {
    config,
    service,
    templateChanged,
    live,
    spare,
    pending: parameter + "-pending",
  } as const
}
