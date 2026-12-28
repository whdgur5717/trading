import { spawn, execFile } from "node:child_process"
import { promisify } from "node:util"
import { setTimeout as delay } from "node:timers/promises"
import assert from "node:assert/strict"
import type { Versions } from "./production.ts"

const origin = "http://127.0.0.1:18081"
type Preview = "front" | "back"

export function forward(host: string) {
  // 8081은 보안 그룹에서 허용하지 않는다. SSM은 앱 호스트의 localhost로 연결한다.
  const tunnel = spawn(
    "aws",
    [
      "ssm",
      "start-session",
      "--target",
      host,
      "--document-name",
      "AWS-StartPortForwardingSession",
      "--parameters",
      JSON.stringify({ portNumber: ["8081"], localPortNumber: ["18081"] }),
    ],
    { detached: true, stdio: ["ignore", "ignore", "inherit"] }
  )
  return () => {
    if (tunnel.pid && tunnel.exitCode === null && !tunnel.signalCode)
      process.kill(-tunnel.pid, "SIGTERM")
  }
}

export async function verifyRoute(expected: Versions, preview?: Preview) {
  const headers = new Headers({ "X-Release-Probe": "true" })
  if (preview) headers.set("X-Release-Preview", preview)
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(origin + "/health", {
        headers,
        signal: AbortSignal.timeout(5000),
      })
      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), expected)
      console.log(preview ?? "production", expected)
      return
    } catch (error) {
      if (attempt === 12) throw error
      await delay(1500)
    }
  }
}

export async function testPreview(versions: Versions, preview?: Preview) {
  await verifyRoute(versions, preview)
  const run = promisify(execFile)(
    "pnpm",
    [
      "--dir",
      "front",
      "exec",
      "playwright",
      "test",
      "--config=playwright.config.ci.ts",
      "--global-timeout=150000",
    ],
    {
      env: {
        ...process.env,
        PLAYWRIGHT_TEST_BASE_URL: origin,
        RELEASE_PREVIEW: preview,
      },
    }
  )
  run.child.stdout?.pipe(process.stdout)
  run.child.stderr?.pipe(process.stderr)
  await run
}
