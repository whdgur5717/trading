import assert from "node:assert/strict"
import { appendFileSync } from "node:fs"
import { changes } from "./changes.ts"
import { deploy, verifyInitial } from "./deploy.ts"
import { initialize, prepare } from "./stack.ts"

function output(name: string, value: unknown) {
  assert(process.env.GITHUB_OUTPUT)
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `${name}=${JSON.stringify(value)}\n`
  )
}

const { FRONT_IMAGE, BACK_IMAGE, GITHUB_SHA, GITHUB_RUN_ID, RELEASE_PLAN } =
  process.env
const command = process.argv[2]

switch (command) {
  case "prepare":
    output("environment", await prepare())
    break
  case "initialize":
    assert(FRONT_IMAGE && BACK_IMAGE && GITHUB_SHA)
    output(
      "environment",
      await initialize({
        frontImage: FRONT_IMAGE,
        backImage: BACK_IMAGE,
        commit: GITHUB_SHA,
      })
    )
    break
  case "changes": {
    const plan = await changes()
    output("front", plan.builds.includes("front"))
    output("back", plan.builds.includes("back"))
    output("plan", plan)
    break
  }
  case "verify-initial":
    assert(GITHUB_SHA)
    await verifyInitial(GITHUB_SHA)
    break
  case "deploy":
    assert(GITHUB_SHA && GITHUB_RUN_ID && RELEASE_PLAN)
    await deploy({
      frontImage: FRONT_IMAGE,
      backImage: BACK_IMAGE,
      commit: GITHUB_SHA,
      runId: GITHUB_RUN_ID,
      planned: JSON.parse(RELEASE_PLAN),
    })
    break
  default:
    throw new Error(`Unknown deployment command: ${command}`)
}
