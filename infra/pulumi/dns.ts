import assert from "node:assert/strict"
import cloudflare from "@pulumi/cloudflare"
import type pulumi from "@pulumi/pulumi"

export async function configureDns(
  domain: string,
  zoneId: string,
  address: pulumi.Output<string>,
  dependencies: pulumi.Resource[]
) {
  const { results } = await cloudflare.getDnsRecords({
    zoneId,
    name: { exact: domain },
    type: "A",
  })
  assert(results.length <= 1, `Multiple A records for ${domain}`)
  const [existing] = results

  return new cloudflare.DnsRecord(
    "apex",
    {
      zoneId,
      name: domain,
      type: "A",
      content: address,
      proxied: false,
      ttl: 1,
    },
    {
      import: existing ? `${zoneId}/${existing.id}` : undefined,
      protect: true,
      dependsOn: dependencies,
    }
  )
}
