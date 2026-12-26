import { Injectable } from "@nestjs/common"
import { BinanceRestClient } from "./provider/binance/rest/client"
import { FscClient } from "./provider/fsc/rest/client"
import { HyperliquidRestClient } from "./provider/hyperliquid/rest/client"
import { KisRestClient } from "./provider/kis/rest/client"
import { KisTradeClient } from "./provider/kis/websocket/trade/client"
import { OpendartClient } from "./provider/opendart/rest/client"
import type {
  CandlesQuery,
  DisclosureQuery,
  FinancialAccountsQuery,
  IntradayCandlesQuery,
  MarkPriceCandlesQuery,
  MarketDayQuery,
  NightFutureDailyQuery,
  NightFutureIntradayQuery,
  OverseasDailyPricesQuery,
  OverseasFutureQuery,
  OverseasIndexQuery,
  PriceQuery,
  StockSymbol,
} from "./schema"

/**
 * Public seam for external capabilities. Keep provider selection here so
 * application modules never depend on provider-specific clients.
 */
@Injectable()
export class ExternalService {
  constructor(
    private readonly kisRest: KisRestClient,
    private readonly kisTrades: KisTradeClient,
    private readonly fsc: FscClient,
    private readonly opendart: OpendartClient,
    private readonly binance: BinanceRestClient,
    private readonly hyperliquid: HyperliquidRestClient
  ) {}

  price(query: PriceQuery) {
    return this.kisRest.price(query)
  }

  candles(query: CandlesQuery) {
    return this.kisRest.candles(query)
  }

  intradayCandles(query: IntradayCandlesQuery) {
    return this.kisRest.intradayCandles(query)
  }

  kospi200NightContract() {
    return this.kisRest.kospi200NightContract()
  }

  nasdaqFutureContract() {
    return this.kisRest.nasdaqFutureContract()
  }

  nightFuturePrice(symbol: string) {
    return this.kisRest.nightFuturePrice(symbol)
  }

  nightFutureDailyCandles(query: NightFutureDailyQuery) {
    return this.kisRest.nightFutureDailyCandles(query)
  }

  nightFutureIntradayCandles(query: NightFutureIntradayQuery) {
    return this.kisRest.nightFutureIntradayCandles(query)
  }

  indexPrice(symbol: string) {
    return this.kisRest.indexPrice(symbol)
  }

  investorTrading(query: PriceQuery) {
    return this.kisRest.investorTrading(query)
  }

  overseasIndexCandles(query: OverseasIndexQuery) {
    return this.kisRest.overseasIndexCandles(query)
  }

  overseasDailyPrices(query: OverseasDailyPricesQuery) {
    return this.kisRest.overseasDailyPrices(query)
  }

  overseasFuturePrice(query: OverseasFutureQuery) {
    return this.kisRest.overseasFuturePrice(query)
  }

  markPrices(source: "binance" | "hyperliquid") {
    return source === "binance"
      ? this.binance.markPrices()
      : this.hyperliquid.assetContexts()
  }

  markPriceCandles(query: MarkPriceCandlesQuery) {
    return this.binance.markPriceCandles(query)
  }

  async marketDay(query: MarketDayQuery) {
    return this.kisRest.marketDay(query.date)
  }

  dailyStocks(date: string) {
    return this.fsc.dailyStocks(date)
  }

  dailyIndexes(date: string) {
    return this.fsc.dailyIndexes(date)
  }

  corpCode(symbol: string) {
    return this.opendart.corpCode(symbol)
  }

  company(corpCode: string) {
    return this.opendart.company(corpCode)
  }

  disclosures(query: DisclosureQuery) {
    return this.opendart.disclosures(query)
  }

  financialAccounts(query: FinancialAccountsQuery) {
    return this.opendart.financialAccounts(query)
  }

  tradeStream(symbols: StockSymbol[]) {
    return this.kisTrades.watch(symbols)
  }
}
