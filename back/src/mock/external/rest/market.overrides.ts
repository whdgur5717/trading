import {
  getBinanceMarkPriceKlinesMockHandler,
  getBinanceMarkPriceResponseMock,
} from "#generated/binance/rest/api.msw"
import type { BinanceMarkPriceKlinesResponse } from "#generated/binance/rest/api"
import {
  getDomesticStockInquirePriceMockHandler,
  getDomesticStockInquirePriceResponseMock,
  getDomesticStockInquireTimeDailyChartPriceMockHandler,
  getDomesticStockInquireTimeDailyChartPriceResponseMock,
  getOverseasStockDailyPriceMockHandler,
  getOverseasStockDailyPriceResponseMock,
  getOverseasFutureInquirePriceMockHandler,
  getOverseasFutureInquirePriceResponseMock,
} from "#generated/kis/rest/api.msw"

// 개발 서버에서 서로 다른 종목을 조회할 때 동일한 기본 예시가 모든 카드에 표시되지 않게 한다.
const domestic = new Map([
  ["005930", { price: 186500, change: 2200 }],
  ["000660", { price: 1251000, change: -9000 }],
  ["091160", { price: 88720, change: 20 }],
])

const overseas = new Map([
  ["MU", ["771.03", "-0.37"]],
  ["TSM", ["349.85", "0.80"]],
  ["SOXX", ["143.13", "1.79"]],
  ["SKHY", ["125.34", "-0.42"]],
])

export const stockOverrides = [
  getDomesticStockInquirePriceMockHandler(({ request }) => {
    const data = getDomesticStockInquirePriceResponseMock()
    const stock = domestic.get(
      new URL(request.url).searchParams.get("FID_INPUT_ISCD") ?? ""
    )
    if (!stock) return data
    const { price, change } = stock
    return {
      ...data,
      output: {
        ...data.output,
        stck_prpr: String(price),
        prdy_vrss: String(change),
        prdy_ctrt: ((change / (price - change)) * 100).toFixed(2),
        stck_oprc: String(price - change),
        stck_hgpr: String(price + Math.abs(change)),
        stck_lwpr: String(price - Math.abs(change)),
      },
    }
  }),
  getDomesticStockInquireTimeDailyChartPriceMockHandler(({ request }) => {
    const query = new URL(request.url).searchParams
    const data = getDomesticStockInquireTimeDailyChartPriceResponseMock()
    const stock = domestic.get(query.get("FID_INPUT_ISCD") ?? "")
    if (!stock) return data
    const date = query.get("FID_INPUT_DATE_1")!
    const time = query.get("FID_INPUT_HOUR_1")!
    const last = Math.min(
      930,
      Number(time.slice(0, 2)) * 60 + Number(time.slice(2, 4))
    )
    const output2 = Array.from(
      { length: Math.min(120, Math.max(0, last - 539)) },
      (_, i) => {
        const m = last - i
        const t = (m - 540) / 390
        const value =
          stock.price -
          stock.change * (1 - t) +
          stock.price *
            0.0035 *
            (Math.sin(t * 18) + 0.65 * Math.sin(t * 51)) *
            (1 - t)
        const price = String(Math.round(value))
        return {
          ...data.output2[0],
          stck_bsop_date: date,
          stck_cntg_hour:
            String(Math.floor(m / 60)).padStart(2, "0") +
            String(m % 60).padStart(2, "0") +
            "00",
          stck_prpr: price,
          stck_oprc: price,
          stck_hgpr: price,
          stck_lwpr: price,
        }
      }
    )
    return { ...data, output2 }
  }),
  getOverseasStockDailyPriceMockHandler(({ request }) => {
    const data = getOverseasStockDailyPriceResponseMock()
    const symbol = new URL(request.url).searchParams.get("SYMB")!
    const pair = overseas.get(symbol)
    if (!pair) return data
    return {
      ...data,
      output2: [{ ...data.output2[0], clos: pair[0], rate: pair[1] }],
    }
  }),
  getOverseasFutureInquirePriceMockHandler(() => {
    const data = getOverseasFutureInquirePriceResponseMock()
    return {
      ...data,
      output1: {
        ...data.output1,
        last_price: "2205500",
        prev_price: "2200000",
      },
    }
  }),
]

export const binanceChartOverride = getBinanceMarkPriceKlinesMockHandler(
  ({ request }) => {
    const query = new URL(request.url).searchParams
    const mark = getBinanceMarkPriceResponseMock().find(
      (item) => item.symbol === query.get("symbol")
    )
    if (!mark || query.get("interval") !== "15m") return []
    const step = 900_000
    const start = Math.ceil(Number(query.get("startTime")) / step) * step
    const end = Number(query.get("endTime"))
    const rows: BinanceMarkPriceKlinesResponse = []
    for (let ms = start; ms <= end && rows.length < 96; ms += step) {
      const i = (end - ms) / step
      const value =
        Number(mark.markPrice) *
        (1 +
          0.004 * Math.sin(i / 4) +
          0.002 * Math.cos(i * 2) -
          (mark.symbol === "SAMSUNGUSDT" ? 0.00016 : 0.000036) * i)
      const price = value.toFixed(4)
      rows.push([
        ms,
        price,
        price,
        price,
        price,
        "0",
        ms + step - 1,
        "0",
        0,
        "0",
        "0",
        "0",
      ])
    }
    return rows
  }
)
