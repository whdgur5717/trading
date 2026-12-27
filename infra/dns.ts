import cloudflare from "@pulumi/cloudflare"
import type pulumi from "@pulumi/pulumi"

type Record = {
  id: string
  type: "A" | "AAAA"
  content: string
  proxied: boolean
  ttl: number
}

export async function configureDns(
  domain: string,
  config: pulumi.Config,
  address: pulumi.Output<string>,
  dependencies: pulumi.Resource[]
) {
  const mode = config.require("dnsMode", {
    allowedValues: ["adopt", "direct", "restore"],
  })
  const zoneId = config.require("zoneId")
  const original = config.requireObject<Record[]>("apexRecords")
  if (
    original[0]?.type !== "A" ||
    new Set(original.map((r) => r.id)).size !== original.length
  ) {
    throw new Error(
      "기존 A 레코드를 맨 앞에 두고 주소별로 고유한 ID를 지정하세요."
    )
  }

  // 일부 주소만 바꾸면 접속할 때마다 서로 다른 서버로 갈 수 있다.
  const { results } = await cloudflare.getDnsRecords({
    zoneId,
    name: { exact: domain },
  })
  const live = results.filter((r) => r.type === "A" || r.type === "AAAA")
  const complete =
    live.length === original.length &&
    original.every((record) =>
      live.some(
        (r) =>
          r.type === record.type &&
          r.content === record.content &&
          r.ttl === record.ttl &&
          r.proxied === record.proxied &&
          (mode !== "adopt" || r.id === record.id)
      )
    )
  const primary = live.find((r) => r.id === original[0].id && r.type === "A")
  const switched = live.length === 1 && primary?.proxied === false
  if (!primary || (!complete && (mode === "adopt" || !switched))) {
    throw new Error(
      "현재 도메인의 A·AAAA 레코드와 전환 계획이 일치하지 않습니다."
    )
  }

  const direct = mode === "direct"
  const records: cloudflare.DnsRecord[] = []
  for (const [i, record] of original.entries()) {
    if (direct && i > 0) continue
    records.push(
      new cloudflare.DnsRecord(
        `apex-${record.id}`,
        {
          zoneId,
          name: domain,
          type: record.type,
          content: direct ? address : record.content,
          proxied: direct ? false : record.proxied,
          ttl: direct ? 1 : record.ttl,
        },
        {
          // 복구 때 삭제됐던 레코드는 새 ID로 다시 만든다.
          import:
            mode === "adopt" || i === 0 ? `${zoneId}/${record.id}` : undefined,
          protect: i === 0,
          dependsOn: dependencies,
        }
      )
    )
  }
  return records
}
