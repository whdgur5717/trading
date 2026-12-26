import { Injectable } from "@nestjs/common"
import { err, ResultAsync, type Result } from "neverthrow"
import type { ExternalError } from "../external/error"
import type { Indicator, IndicatorSymbol } from "./prices.schema"
import { ExternalService } from "../external/external.service"
import { StocksService } from "../stocks/stocks.service"

@Injectable()
export class PricesService {
  constructor(
    private readonly stocksService: StocksService,
    private readonly externalService: ExternalService
  ) {}

  getMarks(source: "binance" | "hyperliquid") {
    return this.externalService.markPrices(source)
  }

  async getIndicator(
    symbol: IndicatorSymbol
  ): Promise<Result<Indicator, ExternalError>> {
    const base = { symbol, date: null, time: null, contract: null }
    const external = this.externalService

    switch (symbol) {
      case "KOSPI": {
        const result = await external.indexPrice("0001")
        return result.map(({ currentPrice, changeRate }) => ({
          ...base,
          currentPrice,
          changeRate,
        }))
      }
      case "KOSPI200_NIGHT": {
        const contract = await external.kospi200NightContract()
        if (contract.isErr()) return err(contract.error)
        const result = await external.nightFuturePrice(contract.value)
        return result.map(({ currentPrice, changeRate }) => ({
          ...base,
          currentPrice,
          changeRate,
          contract: contract.value,
        }))
      }
      case "NQ": {
        const contract = await external.nasdaqFutureContract()
        if (contract.isErr()) return err(contract.error)
        const result = await external.overseasFuturePrice(contract.value)
        return result.map(({ currentPrice, changeRate, date, time }) => ({
          symbol,
          currentPrice,
          changeRate,
          date,
          time,
          contract: contract.value.symbol,
        }))
      }
      case "USDKRW":
      case "SOX": {
        const query =
          symbol === "USDKRW"
            ? { market: "currency" as const, symbol: "FX@KRW" }
            : { market: "index" as const, symbol }
        const result = await external.overseasIndexCandles({
          ...query,
          session: "regular",
        })
        return result.map(({ currentPrice, changeRate, candles }) => ({
          ...base,
          currentPrice,
          changeRate,
          date: candles[0]?.date ?? null,
          time: candles[0]?.time ?? null,
        }))
      }
      default: {
        const result = await external.overseasDailyPrices({
          symbol,
          exchange: symbol === "TSM" ? "NYSE" : "NASDAQ",
        })
        return result.map(([latest]) => ({
          ...base,
          currentPrice: latest?.closePrice ?? null,
          changeRate: latest?.changeRate ?? null,
          date: latest?.date ?? null,
        }))
      }
    }
  }

  getPrice(symbol: string) {
    return this.stocksService.getBySymbol(symbol).asyncAndThen((stock) =>
      ResultAsync.fromSafePromise(
        this.externalService.price({
          symbol,
          quotationMarket: stock.quotationMarket,
        })
      )
        .andThen((price) => price)
        .map((price) => ({
          symbol,
          currentPrice: String(price.currentPrice),
          openPrice: String(price.openPrice),
          highPrice: String(price.highPrice),
          lowPrice: String(price.lowPrice),
          volume: String(price.volume),
          changePrice: String(price.changePrice),
          changeRate: String(price.changeRate),
        }))
    )
  }
}
