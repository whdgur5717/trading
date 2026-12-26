import { Injectable } from "@nestjs/common"
import { sortBy, uniqBy } from "es-toolkit"
import { ResultAsync, ok, err, type Result } from "neverthrow"
import type { ExternalError } from "../external/error"
import type { StockError } from "../stocks/stocks.errors"
import { ExternalService } from "../external/external.service"
import { StocksService } from "../stocks/stocks.service"
import {
  MAX_CANDLE_COUNT,
  type Candle,
  type Candles,
  type CandlesQuery,
} from "./candles.schema"

const KST_TIME_ZONE = "Asia/Seoul"

@Injectable()
export class CandlesService {
  constructor(
    private readonly stocksService: StocksService,
    private readonly externalService: ExternalService
  ) {}

  getMarkCandles(symbol: "005930" | "000660") {
    const endTimeMs = Date.now()
    return this.externalService.markPriceCandles({
      symbol,
      interval: "15m",
      startTimeMs: endTimeMs - 86_400_000,
      endTimeMs,
    })
  }

  async getIntraday(
    symbol: string,
    date: string
  ): Promise<Result<Candle[], StockError | ExternalError>> {
    const stock = this.stocksService.getBySymbol(symbol)
    if (stock.isErr()) return err(stock.error)
    const candles: Candle[] = []
    let time = "15:30:00"
    // 한투는 한 번에 120개까지만 반환한다. 마지막 분봉의 직전 분부터 이어서 조회한다.
    while (time >= "09:00:00") {
      const result = await this.externalService.intradayCandles({
        symbol,
        date,
        time,
        quotationMarket: stock.value.quotationMarket,
      })
      if (result.isErr()) return err(result.error)
      const rows = result.value.filter(
        (row) => row.date === date && row.time >= "09:00:00" && row.time <= time
      )
      if (!rows.length) break
      for (const row of rows) {
        candles.push({
          ...toResponseCandle(row),
          timestamp: date + "T" + row.time + "+09:00",
        })
      }
      if (result.value.length < 120) break
      const earliest = rows.reduce((a, b) => (a.time < b.time ? a : b))
      const before = new Date(date + "T" + earliest.time + "Z")
      before.setUTCMinutes(before.getUTCMinutes() - 1)
      time = before.toISOString().slice(11, 19)
    }
    return ok(
      sortBy(
        uniqBy(candles, (item) => item.timestamp),
        [(item) => item.timestamp]
      )
    )
  }

  getCandles(query: CandlesQuery) {
    return this.stocksService
      .getBySymbol(query.symbol)
      .asyncAndThen((stock) => {
        const before = query.before ?? kstDate(new Date())

        return ResultAsync.fromSafePromise(
          this.externalService.candles({
            symbol: query.symbol,
            interval: query.interval,
            count: query.count,
            before,
            quotationMarket: stock.quotationMarket,
          })
        )
          .andThen((candles) => candles)
          .map((candles) => {
            const responseCandles = candles.map(toResponseCandle)

            return {
              symbol: query.symbol,
              interval: query.interval,
              candles: responseCandles,
              nextBefore:
                responseCandles.length < query.count
                  ? null
                  : (responseCandles.at(-1)?.timestamp.slice(0, 10) ?? null),
            } satisfies Candles
          })
      })
  }

  async getCandlesFromDate(query: {
    symbol: string
    interval: "1d"
    from: string
  }) {
    const candles: Candle[] = []
    let before: string | undefined

    for (;;) {
      const result = await this.getCandles({
        symbol: query.symbol,
        interval: query.interval,
        before,
        count: MAX_CANDLE_COUNT,
      })

      if (result.isErr()) {
        return result
      }

      candles.push(
        ...result.value.candles.filter(
          (candle) => candle.timestamp.slice(0, 10) >= query.from
        )
      )

      if (
        result.value.nextBefore === null ||
        result.value.candles.some(
          (candle) => candle.timestamp.slice(0, 10) <= query.from
        )
      ) {
        return ok({
          symbol: query.symbol,
          interval: query.interval,
          candles: sortBy(
            uniqBy(candles, (candle) => candle.timestamp.slice(0, 10)),
            [(candle) => candle.timestamp]
          ),
          nextBefore: null,
        } satisfies Candles)
      }

      before = result.value.nextBefore
    }
  }
}

function toResponseCandle(candle: {
  readonly date: string
  readonly openPrice: number
  readonly highPrice: number
  readonly lowPrice: number
  readonly closePrice: number
  readonly volume: number
}): Candle {
  return {
    timestamp: `${candle.date}T09:00:00+09:00`,
    openPrice: String(candle.openPrice),
    highPrice: String(candle.highPrice),
    lowPrice: String(candle.lowPrice),
    closePrice: String(candle.closePrice),
    volume: String(candle.volume),
  }
}

function kstDate(date: Date): string {
  const values = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: KST_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(date)
      .filter(({ type }) => type !== "literal")
      .map(({ type, value }) => [type, value])
  )

  return `${values.year}-${values.month}-${values.day}`
}
