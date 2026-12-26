import { z } from "zod"

export const marketVenueParamSchema = z.object({
  venue: z.enum(["KRX", "NXT", "US"]).meta({ example: "NXT" }),
})

export const marketStatusSchema = z.object({
  kind: z.enum(["OPEN", "BREAK", "CLOSED"]).meta({ example: "BREAK" }),
  statuses: z
    .array(
      z.enum([
        "장전시간외종가",
        "시가단일가",
        "데이마켓",
        "데이마켓종료",
        "프리마켓",
        "프리마켓종료",
        "정규장",
        "정규장종료",
        "종가단일가",
        "애프터마켓시가단일가",
        "애프터마켓",
        "애프터마켓종료",
        "장후시간외종가",
        "장마감",
      ])
    )
    .meta({ example: ["프리마켓종료"] }),
  isHoliday: z.boolean().meta({ example: false }),
})
