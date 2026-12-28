import { createHash } from "node:crypto"
import { readFileSync, readdirSync } from "node:fs"

// Pulumi가 실제 읽은 인프라 코드와 배포 커밋이 같은지 확인한다.
export function infrastructureRevision() {
  const root = new URL("./", import.meta.url)
  const files = readdirSync(root)
    .filter((name) =>
      /\.ts$|Caddyfile$|\.sh$|^(Pulumi\.yaml|cloudwatch-agent\.json)$/.test(
        name
      )
    )
    .sort()
  files.push("../package.json")
  const hash = createHash("sha256")
  for (const file of files) {
    hash
      .update(file)
      .update("\0")
      .update(readFileSync(new URL(file, root)))
      .update("\0")
  }
  return hash.digest("hex")
}
