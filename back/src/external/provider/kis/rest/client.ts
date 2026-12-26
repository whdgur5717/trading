import { Injectable } from "@nestjs/common"
import { err, ok, type Result } from "neverthrow"
import { rest } from "#generated/kis/rest/api"
import { HttpRequestProvider } from "../../../../common/http/httpRequest.provider"
import { externalErrors, type ExternalError } from "../../../error"
import type {
  CandlesQuery,
  IntradayCandlesQuery,
  MarketDay,
  NightFutureDailyQuery,
  NightFutureIntradayQuery,
  OverseasDailyPricesQuery,
  OverseasFutureQuery,
  OverseasIndexQuery,
  PriceQuery,
  TradingDate,
} from "../../../schema"
import { publicRequest } from "../../public-request"
import {
  kospi200NightContractMapper,
  nasdaqFutureContractMapper,
  nasdaqFutureMaster,
  nightFutureMaster,
} from "../night-future-contract"
import { KisRestRequest } from "./request"
import {
  candlesMapper,
  indexPriceMapper,
  intradayCandlesMapper,
  investorTradingMapper,
  marketDayMapper,
  nightFutureDailyCandlesMapper,
  nightFutureIntradayCandlesMapper,
  nightFuturePriceMapper,
  overseasDailyPricesMapper,
  overseasFuturePriceMapper,
  overseasIndexMapper,
  priceMapper,
  quotationMarketCode,
} from "./schema"

@Injectable()
export class KisRestClient {
  constructor(
    private readonly requestProvider: KisRestRequest,
    private readonly http: HttpRequestProvider
  ) {}

  price(query: PriceQuery) {
    return this.requestProvider.get(
      rest.domesticStockInquirePrice,
      {
        FID_COND_MRKT_DIV_CODE: quotationMarketCode[query.quotationMarket],
        FID_INPUT_ISCD: query.symbol,
      },
      priceMapper
    )
  }

  async candles(query: CandlesQuery) {
    const startDate = this.tradingDateDaysBefore(
      query.before,
      Math.max(30, query.count * 3)
    )
    const candles = await this.requestProvider.get(
      rest.domesticStockInquireDailyItemChartPrice,
      {
        FID_COND_MRKT_DIV_CODE: quotationMarketCode[query.quotationMarket],
        FID_INPUT_ISCD: query.symbol,
        FID_INPUT_DATE_1: this.compactDate(startDate),
        FID_INPUT_DATE_2: this.compactDate(query.before),
        FID_PERIOD_DIV_CODE: "D",
        FID_ORG_ADJ_PRC: "0",
      },
      candlesMapper
    )

    return candles.map((items) =>
      items
        .filter((candle) => candle.date <= query.before)
        .slice(0, query.count)
    )
  }

  intradayCandles(query: IntradayCandlesQuery) {
    return this.requestProvider.get(
      rest.domesticStockInquireTimeDailyChartPrice,
      {
        FID_COND_MRKT_DIV_CODE: quotationMarketCode[query.quotationMarket],
        FID_INPUT_ISCD: query.symbol,
        FID_INPUT_DATE_1: this.compactDate(query.date),
        FID_INPUT_HOUR_1: query.time.replaceAll(":", ""),
        FID_PW_DATA_INCU_YN: "N",
        FID_FAKE_TICK_INCU_YN: "",
      },
      intradayCandlesMapper
    )
  }

  kospi200NightContract() {
    return publicRequest(
      this.http,
      { ...nightFutureMaster, provider: "kis", responseType: "arraybuffer" },
      kospi200NightContractMapper
    )
  }

  nasdaqFutureContract() {
    return publicRequest(
      this.http,
      { ...nasdaqFutureMaster, provider: "kis", responseType: "arraybuffer" },
      nasdaqFutureContractMapper
    )
  }

  nightFuturePrice(symbol: string) {
    return this.requestProvider.get(
      rest.domesticFutureInquirePrice,
      { FID_COND_MRKT_DIV_CODE: "CM", FID_INPUT_ISCD: symbol },
      nightFuturePriceMapper
    )
  }

  nightFutureDailyCandles(query: NightFutureDailyQuery) {
    return this.requestProvider.get(
      rest.domesticFutureInquireDailyFuopChartPrice,
      {
        FID_COND_MRKT_DIV_CODE: "CM",
        FID_INPUT_ISCD: query.symbol,
        FID_INPUT_DATE_1: this.compactDate(query.from),
        FID_INPUT_DATE_2: this.compactDate(query.to),
        FID_PERIOD_DIV_CODE: "D",
      },
      nightFutureDailyCandlesMapper
    )
  }

  nightFutureIntradayCandles(query: NightFutureIntradayQuery) {
    const time = query.time.replaceAll(":", "")
    const hour = Number(time.slice(0, 2))
    return this.requestProvider.get(
      rest.domesticFutureInquireTimeFuopChartPrice,
      {
        FID_COND_MRKT_DIV_CODE: "CM",
        FID_INPUT_ISCD: query.symbol,
        FID_HOUR_CLS_CODE: "60",
        FID_PW_DATA_INCU_YN: "Y",
        FID_FAKE_TICK_INCU_YN: "N",
        FID_INPUT_DATE_1: this.compactDate(query.tradingDate),
        FID_INPUT_HOUR_1: hour <= 6 ? String(hour + 24) + time.slice(2) : time,
      },
      nightFutureIntradayCandlesMapper
    )
  }

  indexPrice(symbol: string) {
    return this.requestProvider.get(
      rest.domesticStockInquireIndexPrice,
      { FID_COND_MRKT_DIV_CODE: "U", FID_INPUT_ISCD: symbol },
      indexPriceMapper
    )
  }

  investorTrading(query: PriceQuery) {
    return this.requestProvider.get(
      rest.domesticStockInquireInvestor,
      {
        FID_COND_MRKT_DIV_CODE: quotationMarketCode[query.quotationMarket],
        FID_INPUT_ISCD: query.symbol,
      },
      investorTradingMapper
    )
  }

  overseasIndexCandles(query: OverseasIndexQuery) {
    const market = { index: "N", currency: "X", krw: "KX" } as const
    return this.requestProvider.get(
      rest.overseasPriceInquireTimeIndexChartPrice,
      {
        FID_COND_MRKT_DIV_CODE: market[query.market],
        FID_INPUT_ISCD: query.symbol,
        FID_HOUR_CLS_CODE: query.session === "regular" ? "0" : "1",
        FID_PW_DATA_INCU_YN: "Y",
      },
      overseasIndexMapper(query.symbol)
    )
  }

  overseasDailyPrices(query: OverseasDailyPricesQuery) {
    const exchange = { NASDAQ: "NAS", NYSE: "NYS", AMEX: "AMS" } as const
    return this.requestProvider.get(
      rest.overseasStockDailyPrice,
      {
        AUTH: "",
        EXCD: exchange[query.exchange],
        SYMB: query.symbol,
        GUBN: "0",
        BYMD: query.before ? this.compactDate(query.before) : "",
        MODP: "0",
      },
      overseasDailyPricesMapper
    )
  }

  async overseasFuturePrice(query: OverseasFutureQuery) {
    const api = rest.overseasFutureInquirePrice
    const result = await this.requestProvider.get(
      api,
      { SRS_CD: query.symbol },
      overseasFuturePriceMapper(query.priceExponent)
    )
    return result.andThen((price) =>
      price === null
        ? err(
            externalErrors.dataNotFound({
              provider: "kis",
              endpoint: api.path,
              upstreamStatus: 200,
              upstreamCode: null,
            })
          )
        : ok(price)
    )
  }

  async marketDay(
    date: TradingDate
  ): Promise<Result<MarketDay, ExternalError>> {
    const days = await this.requestProvider.get(
      rest.domesticStockChkHoliday,
      {
        BASS_DT: this.compactDate(date),
        CTX_AREA_FK: "",
        CTX_AREA_NK: "",
      },
      marketDayMapper
    )

    if (days.isErr()) {
      return err(days.error)
    }

    const day = days.value.find((item) => item.date === date)

    if (!day) {
      return err(
        externalErrors.dataNotFound({
          provider: "kis",
          endpoint: rest.domesticStockChkHoliday.path,
          upstreamStatus: null,
          upstreamCode: null,
        })
      )
    }

    return ok(day)
  }

  private compactDate(date: TradingDate): string {
    return date.replaceAll("-", "")
  }

  private tradingDateDaysBefore(date: TradingDate, days: number): TradingDate {
    const value = new Date(`${date}T00:00:00.000Z`)
    value.setUTCDate(value.getUTCDate() - days)

    return [
      value.getUTCFullYear(),
      String(value.getUTCMonth() + 1).padStart(2, "0"),
      String(value.getUTCDate()).padStart(2, "0"),
    ].join("-")
  }
}
