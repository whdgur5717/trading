import { execFileSync } from "node:child_process"
import { appendFileSync } from "node:fs"
import { production } from "./production.ts"

const current = process.env.RELEASE_PARAMETER ? await production() : undefined
const builds: string[] = []
for (const name of ["front", "back"] as const) {
  const base = current?.live[name]
  const changed =
    !base ||
    current?.templateChanged[name] ||
    JSON.parse(
      execFileSync(
        "pnpm",
        [
          "exec",
          "turbo",
          "query",
          "affected",
          "--packages",
          name,
          "--base",
          base,
          "--head",
          "HEAD",
        ],
        { encoding: "utf8" }
      )
    ).data.affectedPackages.items.some(
      (item: { name: string }) => item.name === name
    )
  if (changed) builds.push(name)
  console.log(name, base ?? "initial", changed ? "build" : "unchanged")
  appendFileSync(process.env.GITHUB_OUTPUT!, `${name}=${changed}\n`)
}
appendFileSync(
  process.env.GITHUB_OUTPUT!,
  `plan=${JSON.stringify({ live: current?.live, builds })}\n`
)
