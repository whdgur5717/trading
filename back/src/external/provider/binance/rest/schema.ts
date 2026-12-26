import { z } from "zod"
import {
  BinanceMarkPriceKlinesResponse,
  BinanceMarkPriceResponse,
} from "#generated/binance/rest/api"
import {
  markPriceCandleSchema,
  markPriceSchema,
  type MarkPrice,
} from "../../../schema"

export const binanceSymbols = {
  "005930": "SAMSUNGUSDT",
  "000660": "SKHYNIXUSDT",
} as const

export const markPricesMapper = z
  .pipe(
    BinanceMarkPriceResponse,
    z.transform((response) => {
      const prices = Array.isArray(response) ? response : [response]
      return Object.entries(binanceSymbols).flatMap<MarkPrice>(
        ([symbol, contract]) => {
          const row = prices.find((item) => item.symbol === contract)
          return row
            ? [
                {
                  symbol,
                  markPrice: Number(row.markPrice),
                  observedAtMs: row.time,
                },
              ]
            : []
        }
      )
    })
  )
  .pipe(z.array(markPriceSchema))

export const markPriceCandlesMapper = z
  .pipe(
    BinanceMarkPriceKlinesResponse,
    z.transform((rows) =>
      rows.map(([openTimeMs, open, high, low, close, , closeTimeMs]) => ({
        openTimeMs,
        closeTimeMs,
        openPrice: Number(open),
        highPrice: Number(high),
        lowPrice: Number(low),
        closePrice: Number(close),
      }))
    )
  )
  .pipe(z.array(markPriceCandleSchema))
