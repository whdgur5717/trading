import { z } from "zod"
import {
  DomesticFutureInquireDailyFuopChartPriceResponse,
  DomesticFutureInquirePriceResponse,
  DomesticFutureInquireTimeFuopChartPriceResponse,
  DomesticStockChkHolidayResponse,
  DomesticStockInquireDailyItemChartPriceResponse,
  DomesticStockInquireIndexPriceResponse,
  DomesticStockInquireInvestorResponse,
  DomesticStockInquirePriceResponse,
  DomesticStockInquireTimeDailyChartPriceResponse,
  OverseasFutureInquirePriceResponse,
  OverseasPriceInquireTimeIndexChartPriceResponse,
  OverseasStockDailyPriceResponse,
} from "#generated/kis/rest/api"
import {
  candleSchema,
  indexPriceSchema,
  intradayCandleSchema,
  investorTradingSchema,
  nightFutureIntradayCandleSchema,
  nightFuturePriceSchema,
  overseasDailyPriceSchema,
  overseasFuturePriceSchema,
  overseasIndexSchema,
  priceSchema,
  type QuotationMarket,
} from "../../../schema"

export const quotationMarketCode = {
  KRX: "J",
  NXT: "NX",
  CONSOLIDATED: "UN",
} as const satisfies Record<QuotationMarket, string>

export const responseMetaSchema = z.object({
  rt_cd: z.string(),
  msg_cd: z.string().optional(),
  msg1: z.string().optional(),
})

export const accessTokenSchema = z.object({
  access_token: z.string().min(1),
  access_token_token_expired: z.string().optional(),
  expires_in: z.coerce.number().int().positive().optional(),
  token_type: z.string().optional(),
})

export const approvalKeySchema = z.object({
  approval_key: z.string().min(1),
})

export type AccessToken = z.output<typeof accessTokenSchema>
export type ApprovalKey = z.output<typeof approvalKeySchema>

export const priceMapper = z
  .pipe(
    DomesticStockInquirePriceResponse,
    z.transform(({ output }) => ({
      currentPrice: Number(output.stck_prpr),
      openPrice: Number(output.stck_oprc),
      highPrice: Number(output.stck_hgpr),
      lowPrice: Number(output.stck_lwpr),
      volume: Number(output.acml_vol),
      changePrice: Number(output.prdy_vrss),
      changeRate: Number(output.prdy_ctrt),
    }))
  )
  .pipe(priceSchema)

export const candlesMapper = z
  .pipe(
    DomesticStockInquireDailyItemChartPriceResponse,
    z.transform(({ output2 }) =>
      output2
        .map((candle) => ({
          date: `${candle.stck_bsop_date.slice(0, 4)}-${candle.stck_bsop_date.slice(4, 6)}-${candle.stck_bsop_date.slice(6, 8)}`,
          openPrice: Number(candle.stck_oprc),
          highPrice: Number(candle.stck_hgpr),
          lowPrice: Number(candle.stck_lwpr),
          closePrice: Number(candle.stck_clpr),
          volume: Number(candle.acml_vol),
        }))
        .sort((left, right) => right.date.localeCompare(left.date))
    )
  )
  .pipe(z.array(candleSchema))

export const marketDayMapper = z.pipe(
  DomesticStockChkHolidayResponse,
  z.transform(({ output }) =>
    output.map((day) => ({
      date: `${day.bass_dt.slice(0, 4)}-${day.bass_dt.slice(4, 6)}-${day.bass_dt.slice(6, 8)}`,
      isBusinessDay: day.bzdy_yn === "Y",
      isTradingDay: day.tr_day_yn === "Y",
      isOpenDay: day.opnd_yn === "Y",
      isSettlementDay: day.sttl_day_yn === "Y",
    }))
  )
)

function dateText(value: string) {
  return value.trim().replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3")
}

function timeText(value: string) {
  return value.trim().replace(/^(\d{2})(\d{2})(\d{2})$/, "$1:$2:$3")
}

function numberText(value: string | undefined, exponent = 0) {
  const text = value?.trim()
  if (!text) return null
  if (exponent === 0) return Number(text)
  // 해외선물 가격은 종목 마스터의 계산 소수점(sCalcDesz)을 적용한다.
  return Number(`${text}e${exponent}`)
}

export const intradayCandlesMapper = z
  .pipe(
    DomesticStockInquireTimeDailyChartPriceResponse,
    z.transform(({ output2 }) =>
      output2.map((row) => ({
        date: dateText(row.stck_bsop_date),
        time: timeText(row.stck_cntg_hour),
        openPrice: numberText(row.stck_oprc),
        highPrice: numberText(row.stck_hgpr),
        lowPrice: numberText(row.stck_lwpr),
        closePrice: numberText(row.stck_prpr),
        volume: numberText(row.cntg_vol),
      }))
    )
  )
  .pipe(z.array(intradayCandleSchema))

export const nightFuturePriceMapper = z
  .pipe(
    DomesticFutureInquirePriceResponse,
    z.transform(({ output1 }) => ({
      currentPrice: numberText(output1.futs_prpr),
      basePrice: numberText(output1.futs_sdpr),
      previousClose: numberText(output1.futs_prdy_clpr),
      changePrice: numberText(output1.futs_prdy_vrss),
      changeRate: numberText(output1.futs_prdy_ctrt),
      volume: numberText(output1.acml_vol),
      lastTradingDate: dateText(output1.futs_last_tr_date),
    }))
  )
  .pipe(nightFuturePriceSchema)

export const nightFutureDailyCandlesMapper = z
  .pipe(
    DomesticFutureInquireDailyFuopChartPriceResponse,
    z.transform(({ output2 }) =>
      output2
        .map((row) => ({
          date: dateText(row.stck_bsop_date),
          openPrice: numberText(row.futs_oprc),
          highPrice: numberText(row.futs_hgpr),
          lowPrice: numberText(row.futs_lwpr),
          closePrice: numberText(row.futs_prpr),
          volume: numberText(row.acml_vol),
        }))
        .sort((a, b) => b.date.localeCompare(a.date))
    )
  )
  .pipe(z.array(candleSchema.extend({ date: z.iso.date() })))

export const nightFutureIntradayCandlesMapper = z
  .pipe(
    DomesticFutureInquireTimeFuopChartPriceResponse,
    z.transform(({ output2 }) =>
      output2.map((row) => {
        // 영업일은 그대로 두고 야간장의 24시 이후 체결 시각만 한국 시각으로 되돌린다.
        const raw = row.stck_cntg_hour.trim()
        const hour = Number(raw.slice(0, 2))
        const afterMidnight = hour >= 24
        const time =
          afterMidnight && hour <= 30
            ? String(hour - 24).padStart(2, "0") + raw.slice(2)
            : raw
        return {
          tradingDate: dateText(row.stck_bsop_date),
          time: timeText(time),
          afterMidnight,
          openPrice: numberText(row.futs_oprc),
          highPrice: numberText(row.futs_hgpr),
          lowPrice: numberText(row.futs_lwpr),
          closePrice: numberText(row.futs_prpr),
          volume: numberText(row.cntg_vol),
        }
      })
    )
  )
  .pipe(z.array(nightFutureIntradayCandleSchema))

export const indexPriceMapper = z
  .pipe(
    DomesticStockInquireIndexPriceResponse,
    z.transform(({ output }) => ({
      currentPrice: numberText(output.bstp_nmix_prpr),
      changePrice: numberText(output.bstp_nmix_prdy_vrss),
      changeRate: numberText(output.bstp_nmix_prdy_ctrt),
    }))
  )
  .pipe(indexPriceSchema)

export const investorTradingMapper = z
  .pipe(
    DomesticStockInquireInvestorResponse,
    z.transform(({ output }) =>
      output
        .map((row) => ({
          date: dateText(row.stck_bsop_date),
          foreignNetQuantity: numberText(row.frgn_ntby_qty),
          institutionalNetQuantity: numberText(row.orgn_ntby_qty),
        }))
        .sort((a, b) => b.date.localeCompare(a.date))
    )
  )
  .pipe(z.array(investorTradingSchema))

export const overseasIndexMapper = (symbol: string) =>
  z
    .pipe(
      OverseasPriceInquireTimeIndexChartPriceResponse,
      z.transform(({ output1, output2 }, ctx) => {
        if (output1.stck_shrn_iscd.trim() !== symbol) {
          ctx.addIssue({
            code: "custom",
            message: "요청한 지표와 응답의 종목코드가 다릅니다.",
          })
          return z.NEVER
        }
        return {
          currentPrice: numberText(output1.ovrs_nmix_prpr),
          previousClose: numberText(output1.ovrs_nmix_prdy_clpr),
          changeRate: numberText(output1.prdy_ctrt),
          candles: output2.map((row) => ({
            date: dateText(row.stck_bsop_date),
            time: timeText(row.stck_cntg_hour),
            closePrice: numberText(row.optn_prpr),
          })),
        }
      })
    )
    .pipe(overseasIndexSchema)

export const overseasDailyPricesMapper = z
  .pipe(
    OverseasStockDailyPriceResponse,
    z.transform(({ output2 }) =>
      output2
        .map((row) => ({
          date: dateText(row.xymd),
          closePrice: numberText(row.clos),
          changeRate: numberText(row.rate),
        }))
        .sort((a, b) => b.date.localeCompare(a.date))
    )
  )
  .pipe(z.array(overseasDailyPriceSchema))

export function overseasFuturePriceMapper(exponent: number) {
  return z
    .pipe(
      OverseasFutureInquirePriceResponse,
      z.transform(({ output1 }) => {
        if (!output1?.last_price?.trim()) return null
        return {
          date: output1.proc_date?.trim() ? dateText(output1.proc_date) : null,
          time: output1.proc_time?.trim() ? timeText(output1.proc_time) : null,
          currentPrice: numberText(output1.last_price, exponent),
          previousClose: numberText(output1.prev_price, exponent),
          changeRate: numberText(output1.prev_diff_rate),
        }
      })
    )
    .pipe(overseasFuturePriceSchema.nullable())
}
