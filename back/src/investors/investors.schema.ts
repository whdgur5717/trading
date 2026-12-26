import { z } from "zod"

export const investorsQuerySchema = z.object({
  symbol: z
    .string()
    .regex(/^[A-Z0-9]{1,9}$/)
    .meta({ description: "Listed stock symbol", example: "005930" }),
})

export const investorTradingSchema = z.strictObject({
  date: z.iso.date(),
  foreignNetQuantity: z.number().int().nullable(),
  institutionalNetQuantity: z.number().int().nullable(),
})
