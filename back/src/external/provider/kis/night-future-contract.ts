import { unzipSync } from "fflate"
import { z } from "zod"

export const nightFutureMaster = {
  baseUrl: "https://new.real.download.dws.co.kr",
  api: { method: "get", path: "/common/master/fo_cme_code.mst.zip" },
} as const

export const nasdaqFutureMaster = {
  baseUrl: nightFutureMaster.baseUrl,
  api: { method: "get", path: "/common/master/ffcode.mst.zip" },
} as const

function masterRows(filename: string) {
  return z.instanceof(Uint8Array).transform((archive) => {
    let data: Uint8Array | undefined
    try {
      data = unzipSync(archive, {
        filter: (entry) =>
          entry.name === filename && entry.originalSize <= 4_194_304,
      })[filename]
    } catch {
      return []
    }
    if (!data) return []

    // 한투 마스터의 필드 위치는 문자가 아닌 바이트 단위다.
    return Buffer.from(data).toString("latin1").split(/\r?\n/)
  })
}

export const kospi200NightContractMapper = masterRows("fo_cme_code.mst")
  .transform((rows) =>
    rows
      .filter(
        (row) =>
          row[0] === "1" &&
          row[71] === "1" &&
          row.slice(72, 81).trim() === "2001"
      )
      .map((row) => row.slice(1, 10).trim())
  )
  .pipe(z.tuple([z.string().regex(/^[A-Z0-9]{6}$/)]))
  .transform(([symbol]) => symbol)

// ffcode.mst의 CME NQ 최근월물 중 스프레드를 제외하고 계산 소수점을 함께 읽는다.
export const nasdaqFutureContractMapper = masterRows("ffcode.mst")
  .transform((rows) =>
    rows
      .filter(
        (row) =>
          row.slice(132, 142).trim() === "CME" &&
          row.slice(142, 152).trim() === "NQ" &&
          row.slice(218, 220) === "1N"
      )
      .map((row) => ({
        symbol: row.slice(0, 32).trim(),
        priceExponent: row.slice(160, 165).trim(),
      }))
  )
  .pipe(
    z.tuple([
      z.object({
        symbol: z.string().regex(/^NQ[HMUZ]\d{2}$/),
        priceExponent: z
          .string()
          .regex(/^-?\d+$/)
          .transform(Number),
      }),
    ])
  )
  .transform(([contract]) => contract)
