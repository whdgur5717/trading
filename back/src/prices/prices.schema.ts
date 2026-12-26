import { z } from "zod"
import { stockSymbolSchema } from "../external/schema"

const decimalTextSchema = z.string().min(1)

export const priceQuerySchema = z.object({
  symbol: stockSymbolSchema,
})

export const priceSchema = z.object({
  symbol: stockSymbolSchema,
  currentPrice: decimalTextSchema.meta({ example: "80000" }),
  openPrice: decimalTextSchema.meta({ example: "79000" }),
  highPrice: decimalTextSchema.meta({ example: "81000" }),
  lowPrice: decimalTextSchema.meta({ example: "78000" }),
  volume: decimalTextSchema.meta({ example: "12345678" }),
  changePrice: decimalTextSchema.meta({ example: "10000" }),
  changeRate: decimalTextSchema.meta({ example: "14.29" }),
})

export type PriceQuery = z.infer<typeof priceQuerySchema>
export type Price = z.infer<typeof priceSchema>

export const indicatorQuerySchema = z.object({
  symbol: z
    .enum([
      "KOSPI",
      "KOSPI200_NIGHT",
      "USDKRW",
      "SOX",
      "NQ",
      "NVDA",
      "MU",
      "TSM",
      "SOXX",
      "SKHY",
    ])
    .meta({ example: "USDKRW" }),
})

export const indicatorSchema = z.object({
  symbol: indicatorQuerySchema.shape.symbol,
  currentPrice: z.number().nullable(),
  changeRate: z.number().nullable(),
  date: z.iso.date().nullable(),
  time: z.iso.time().nullable(),
  contract: z.string().nullable(),
})

export const marksQuerySchema = z.object({
  source: z.enum(["binance", "hyperliquid"]).meta({ example: "binance" }),
})

export const markPriceSchema = z.strictObject({
  symbol: z.string().min(1),
  markPrice: z.number().positive(),
  observedAtMs: z.number().int().nonnegative().nullable(),
})

export type IndicatorSymbol = z.infer<typeof indicatorQuerySchema>["symbol"]
export type Indicator = z.infer<typeof indicatorSchema>
