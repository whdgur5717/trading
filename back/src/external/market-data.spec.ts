import { ConfigModule } from "@nestjs/config"
import { Test, type TestingModule } from "@nestjs/testing"
import { http, HttpResponse } from "msw"
import { setupServer } from "msw/node"
import { ok } from "neverthrow"
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import { getBinanceMarkPriceKlinesMockHandler } from "#generated/binance/rest/api.msw"
import { getDomesticStockInquireTimeDailyChartPriceMockHandler } from "#generated/kis/rest/api.msw"
import { rest as binance } from "#generated/binance/rest/api"
import { scenarios as binanceMocks } from "#generated/binance/rest/api.scenarios"
import { rest as hyperliquid } from "#generated/hyperliquid/rest/api"
import { rest as kis } from "#generated/kis/rest/api"
import { scenarios as kisMocks } from "#generated/kis/rest/api.scenarios"
import {
  HttpRequestError,
  HttpRequestProvider,
} from "../common/http/httpRequest.provider"
import { validateEnv } from "../config/env.validation"
import { restHandlers } from "../mock/external/rest/handlers"
import { nightFutureMasterResponse } from "../mock/external/rest/kis.overrides"
import { ExternalModule } from "./external.module"
import { ExternalService } from "./external.service"

const server = setupServer(...restHandlers())
const stock = { symbol: "005930", quotationMarket: "KRX" } as const
const future = { symbol: "NQH27", priceExponent: -2 }
const markQuery = {
  symbol: "000660",
  interval: "15m",
  startTimeMs: 1798083000000,
  endTimeMs: 1798084799999,
} as const

describe("반도체 시세 조회", () => {
  let moduleRef: TestingModule
  let external: ExternalService
  let request: Request

  beforeAll(async () => {
    server.listen({ onUnhandledRequest: "error" })
    server.events.on("request:start", (event) => {
      request = event.request.clone()
    })
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: ".env.test",
          validatePredefined: false,
          validate: validateEnv,
        }),
        ExternalModule,
      ],
    }).compile()
    external = moduleRef.get(ExternalService)
  })

  afterEach(() => {
    server.resetHandlers()
    vi.restoreAllMocks()
  })

  afterAll(async () => {
    server.close()
    await moduleRef.close()
  })

  it("국내 분봉은 지정한 시장과 시각으로 조회하고 체결량을 분봉별로 표시한다", async () => {
    server.use(getDomesticStockInquireTimeDailyChartPriceMockHandler())
    const result = await external.intradayCandles({
      ...stock,
      date: "2026-05-07",
      time: "14:00:00",
    })
    expect(request.headers.get("tr_id")).toBe("FHKST03010230")
    expect(request.headers.get("authorization")).toMatch(/^Bearer /)
    expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({
      FID_COND_MRKT_DIV_CODE: "J",
      FID_INPUT_ISCD: "005930",
      FID_INPUT_DATE_1: "20260507",
      FID_INPUT_HOUR_1: "140000",
      FID_PW_DATA_INCU_YN: "N",
      FID_FAKE_TICK_INCU_YN: "",
    })
    expect(result._unsafeUnwrap()[0]).toEqual({
      date: "2026-05-07",
      time: "14:00:00",
      openPrice: 79900,
      highPrice: 80100,
      lowPrice: 79900,
      closePrice: 80000,
      volume: 2400,
    })
  })

  it("야간선물 마스터에서 스프레드와 다른 지수를 제외하고 교체된 최근월물을 찾는다", async () => {
    expect(await external.kospi200NightContract()).toEqual(ok("A01703"))
    expect(request.headers.has("authorization")).toBe(false)
    expect(request.headers.has("appkey")).toBe(false)
    expect(request.headers.has("appsecret")).toBe(false)
    server.use(
      http.get(
        "https://new.real.download.dws.co.kr/common/master/fo_cme_code.mst.zip",
        () =>
          nightFutureMasterResponse([
            "2D0170601 KR4D01769CS4SP 2706-2709                             00000.0012001     KOSPI200",
            "1A03706".padEnd(71) + "11001     OTHER",
            "1A01709".padEnd(71) + "22001     KOSPI200",
            "1A01706".padEnd(71) + "12001     KOSPI200",
          ])
      )
    )
    expect(await external.kospi200NightContract()).toEqual(ok("A01706"))
  })

  it("마스터가 손상되거나 최근월물이 유일하지 않으면 종목을 임의로 고르지 않는다", async () => {
    const row = "1A01706".padEnd(71) + "12001     KOSPI200"
    for (const response of [
      new HttpResponse("bad zip"),
      nightFutureMasterResponse([]),
      nightFutureMasterResponse([row, row]),
    ]) {
      server.use(
        http.get("*/common/master/fo_cme_code.mst.zip", () => response)
      )
      expect(await external.kospi200NightContract()).toMatchObject({
        error: {
          type: "market.provider_invalid_response",
          data: { provider: "kis" },
        },
      })
    }
  })

  it("야간선물은 조회한 월물로 요청하고 기준가와 전일 종가를 구분한다", async () => {
    const symbol = (await external.kospi200NightContract())._unsafeUnwrap()
    const result = await external.nightFuturePrice(symbol)
    expect(request.headers.get("tr_id")).toBe("FHMIF10000000")
    expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({
      FID_COND_MRKT_DIV_CODE: "CM",
      FID_INPUT_ISCD: "A01703",
    })
    expect(result).toEqual(
      ok({
        currentPrice: 402.5,
        basePrice: 400,
        previousClose: 399.5,
        changePrice: 3,
        changeRate: 0.75,
        volume: 9815,
        lastTradingDate: "2027-03-11",
      })
    )
  })

  it("야간선물 일봉은 선택한 월물과 기간으로 조회하고 최근 영업일부터 반환한다", async () => {
    const result = await external.nightFutureDailyCandles({
      symbol: "A01703",
      from: "2026-12-23",
      to: "2026-12-24",
    })
    expect(request.headers.get("tr_id")).toBe("FHKIF03020100")
    expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({
      FID_COND_MRKT_DIV_CODE: "CM",
      FID_INPUT_ISCD: "A01703",
      FID_INPUT_DATE_1: "20261223",
      FID_INPUT_DATE_2: "20261224",
      FID_PERIOD_DIV_CODE: "D",
    })
    expect(result._unsafeUnwrap()).toMatchObject([
      {
        date: "2026-12-24",
        openPrice: 400,
        highPrice: 403.5,
        lowPrice: 399,
        closePrice: 402.5,
        volume: 9815,
      },
      { date: "2026-12-23", closePrice: 399.5, volume: 9200 },
    ])
  })

  it("야간선물 1분봉은 자정 이후 시각을 24시 이상으로 요청하고 영업일을 보존한다", async () => {
    const result = await external.nightFutureIntradayCandles({
      symbol: "A01703",
      tradingDate: "2026-12-24",
      time: "01:30:00",
    })
    expect(request.headers.get("tr_id")).toBe("FHKIF03020200")
    expect(request.headers.get("custtype")).toBe("P")
    expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({
      FID_COND_MRKT_DIV_CODE: "CM",
      FID_INPUT_ISCD: "A01703",
      FID_HOUR_CLS_CODE: "60",
      FID_PW_DATA_INCU_YN: "Y",
      FID_FAKE_TICK_INCU_YN: "N",
      FID_INPUT_DATE_1: "20261224",
      FID_INPUT_HOUR_1: "253000",
    })
    expect(result._unsafeUnwrap()).toMatchObject([
      {
        tradingDate: "2026-12-24",
        time: "01:30:00",
        afterMidnight: true,
        closePrice: 402.5,
        volume: 5,
      },
      {
        tradingDate: "2026-12-24",
        time: "00:00:00",
        afterMidnight: true,
        volume: 0,
      },
      {
        tradingDate: "2026-12-24",
        time: "23:59:00",
        afterMidnight: false,
        volume: 3,
      },
    ])
  })

  it("야간선물의 자정 전 시각은 그대로 요청하고 비어 있는 분봉을 채우지 않는다", async () => {
    const api = kisMocks.domesticFutureInquireTimeFuopChartPrice
    server.use(
      http.get(`*${api.path}`, () =>
        HttpResponse.json({ ...api.scenarios.success.body, output2: [] })
      )
    )
    expect(
      await external.nightFutureIntradayCandles({
        symbol: "A01706",
        tradingDate: "2027-03-12",
        time: "23:59:00",
      })
    ).toEqual(ok([]))
    expect(new URL(request.url).searchParams.get("FID_INPUT_HOUR_1")).toBe(
      "235900"
    )
  })

  it("코스피 지수와 전일 대비 변동 폭을 구분한다", async () => {
    expect(await external.indexPrice("0001")).toEqual(
      ok({ currentPrice: 3024, changePrice: 24, changeRate: 0.8 })
    )
    expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({
      FID_COND_MRKT_DIV_CODE: "U",
      FID_INPUT_ISCD: "0001",
    })
  })

  it("집계 전 수급과 실제 순매수 0주를 구분하고 최근 거래일부터 반환한다", async () => {
    const body = kisMocks.domesticStockInquireInvestor.scenarios.success.body
    server.use(
      http.get(`*${kis.domesticStockInquireInvestor.path}`, () =>
        HttpResponse.json({
          ...body,
          output: [
            ...body.output,
            {
              ...body.output[0],
              stck_bsop_date: "20260508",
              frgn_ntby_qty: "  ",
              orgn_ntby_qty: "0",
            },
          ],
        })
      )
    )
    expect(await external.investorTrading(stock)).toEqual(
      ok([
        {
          date: "2026-05-08",
          foreignNetQuantity: null,
          institutionalNetQuantity: 0,
        },
        {
          date: "2026-05-07",
          foreignNetQuantity: 120000,
          institutionalNetQuantity: -20000,
        },
      ])
    )
  })

  it("해외지수와 원화 환율은 시장과 시간 구분을 다르게 요청한다", async () => {
    const result = await external.overseasIndexCandles({
      market: "index",
      session: "regular",
      symbol: "SPX",
    })
    expect(Object.fromEntries(new URL(request.url).searchParams)).toMatchObject(
      {
        FID_COND_MRKT_DIV_CODE: "N",
        FID_HOUR_CLS_CODE: "0",
      }
    )
    expect(result._unsafeUnwrap()).toMatchObject({
      currentPrice: 6030,
      previousClose: 6000,
      changeRate: 0.5,
      candles: [
        { date: "2026-05-06", time: "16:00:00", closePrice: 6030 },
        { date: "2026-05-06", time: "15:59:00", closePrice: 6028 },
      ],
    })
    await external.overseasIndexCandles({
      market: "krw",
      session: "extended",
      symbol: "USD",
    })
    expect(Object.fromEntries(new URL(request.url).searchParams)).toMatchObject(
      {
        FID_COND_MRKT_DIV_CODE: "KX",
        FID_HOUR_CLS_CODE: "1",
      }
    )
  })

  it("환율 요청에 다른 지수의 시세가 오면 원화 환산에 사용하지 않는다", async () => {
    const api = kisMocks.overseasPriceInquireTimeIndexChartPrice
    server.use(
      http.get(`*${api.path}`, () =>
        HttpResponse.json(api.scenarios.success.body)
      )
    )
    expect(
      await external.overseasIndexCandles({
        symbol: "FX@KRW",
        market: "currency",
        session: "regular",
      })
    ).toMatchObject({
      error: {
        type: "market.provider_invalid_response",
        data: { provider: "kis" },
      },
    })
  })

  it("나스닥100 최근월물의 코드와 가격 배율을 함께 찾는다", async () => {
    expect(await external.nasdaqFutureContract()).toEqual(ok(future))
  })

  it("해외주식은 지정한 날짜까지의 일별 종가와 등락률을 조회한다", async () => {
    const result = await external.overseasDailyPrices({
      exchange: "NASDAQ",
      symbol: "NVDA",
      before: "2026-05-06",
    })
    expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({
      AUTH: "",
      EXCD: "NAS",
      SYMB: "NVDA",
      GUBN: "0",
      BYMD: "20260506",
      MODP: "0",
    })
    expect(result._unsafeUnwrap()).toEqual([
      { date: "2026-05-06", closePrice: 153, changeRate: 2 },
      { date: "2026-05-05", closePrice: 150, changeRate: -0.66 },
    ])
  })

  it("해외선물의 현재가와 전일 종가에만 종목별 가격 배율을 적용한다", async () => {
    const body = kisMocks.overseasFutureInquirePrice.scenarios.success.body
    server.use(
      http.get(`*${kis.overseasFutureInquirePrice.path}`, () =>
        HttpResponse.json({
          ...body,
          output1: {
            ...body.output1,
            last_price: "   2205525",
            prev_price: "2200000",
          },
        })
      )
    )
    expect(await external.overseasFuturePrice(future)).toEqual(
      ok({
        currentPrice: 22055.25,
        previousClose: 22000,
        changeRate: 0.25,
        date: "2026-05-07",
        time: "14:00:00",
      })
    )
    expect(new URL(request.url).searchParams.get("SRS_CD")).toBe(future.symbol)
  })

  it("해외선물 시세가 빠진 응답을 받으면 가격이 없다고 알린다", async () => {
    server.use(
      http.get(`*${kis.overseasFutureInquirePrice.path}`, () =>
        HttpResponse.json({
          rt_cd: "0",
          msg_cd: "MCA00000",
          msg1: "정상처리 되었습니다.",
        })
      )
    )
    expect(await external.overseasFuturePrice(future)).toMatchObject({
      error: { type: "market.data_not_found", data: { provider: "kis" } },
    })
  })

  it("국내 지수 조회가 거절되면 한투가 보낸 오류 코드를 유지한다", async () => {
    const failure =
      kisMocks.domesticStockInquireIndexPrice.scenarios["error/not-found"]
    server.use(
      http.get(`*${kis.domesticStockInquireIndexPrice.path}`, () =>
        HttpResponse.json(failure.body)
      )
    )
    expect(await external.indexPrice("0001")).toMatchObject({
      error: {
        type: "market.provider_unavailable",
        data: {
          provider: "kis",
          upstreamCode: failure.body.msg_cd,
          upstreamStatus: 200,
        },
      },
    })
  })

  it("바이낸스 전체 시세에서 두 종목의 표시 가격과 기준 시각만 가져온다", async () => {
    expect(await external.markPrices("binance")).toEqual(
      ok([
        {
          symbol: "005930",
          markPrice: 140.19821048,
          observedAtMs: 1797829960204,
        },
        {
          symbol: "000660",
          markPrice: 942.85384365,
          observedAtMs: 1797829960204,
        },
      ])
    )
    expect(request.headers.has("authorization")).toBe(false)
  })

  it("국내 종목코드에 대응하는 선물의 분봉을 시작·종료 시각과 함께 조회한다", async () => {
    server.use(getBinanceMarkPriceKlinesMockHandler())
    const result = await external.markPriceCandles(markQuery)
    expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({
      symbol: "SKHYNIXUSDT",
      interval: "15m",
      startTime: "1798083000000",
      endTime: "1798084799999",
    })
    expect(result._unsafeUnwrap()[0]).toEqual({
      openTimeMs: 1798083000000,
      closeTimeMs: 1798083899999,
      openPrice: 137.85,
      highPrice: 137.86,
      lowPrice: 137.42,
      closePrice: 137.45,
    })
  })

  it("거래 종료 종목이 앞에 있어도 다른 종목의 가격을 잘못 연결하지 않는다", async () => {
    server.use(
      http.post(`*${hyperliquid.hyperliquidMetaAndAssetCtxs.path}`, () =>
        HttpResponse.json([
          {
            universe: [
              { name: "xyz:SMSN", isDelisted: true },
              { name: "xyz:KR200" },
              { name: "xyz:SKHX" },
            ],
          },
          [{ markPx: "100" }, { markPx: "500" }, { markPx: "941.35" }],
        ])
      )
    )
    expect(await external.markPrices("hyperliquid")).toEqual(
      ok([{ symbol: "000660", markPrice: 941.35, observedAtMs: null }])
    )
    expect(await request.json()).toEqual({
      type: "metaAndAssetCtxs",
      dex: "xyz",
    })
  })

  it("종목 수와 가격 수가 다른 시세는 사용하지 않는다", async () => {
    server.use(
      http.post(`*${hyperliquid.hyperliquidMetaAndAssetCtxs.path}`, () =>
        HttpResponse.json([{ universe: [{ name: "xyz:SMSN" }] }, []])
      )
    )
    expect(await external.markPrices("hyperliquid")).toMatchObject({
      error: {
        type: "market.provider_invalid_response",
        data: { provider: "hyperliquid" },
      },
    })
  })

  it("거래소의 조회 오류와 응답 지연을 구분한다", async () => {
    const failure =
      binanceMocks.binanceMarkPriceKlines.scenarios["error/invalid-symbol"]
    server.use(
      http.get(`*${binance.binanceMarkPriceKlines.path}`, () =>
        HttpResponse.json(failure.body, { status: failure.status })
      )
    )
    expect(await external.markPriceCandles(markQuery)).toMatchObject({
      error: {
        type: "market.provider_unavailable",
        data: {
          provider: "binance",
          upstreamStatus: 400,
          upstreamCode: "-1121",
        },
      },
    })
    vi.spyOn(
      moduleRef.get(HttpRequestProvider),
      "request"
    ).mockRejectedValueOnce(new HttpRequestError({ kind: "timeout" }))
    expect(await external.markPrices("hyperliquid")).toMatchObject({
      error: {
        type: "market.provider_timeout",
        data: { provider: "hyperliquid" },
      },
    })
  })
})
