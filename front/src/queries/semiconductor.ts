import { queryOptions } from "@tanstack/react-query"
import type { ResultAsync } from "neverthrow"
import {
  CANDLES_CONTROLLER_INTRADAY,
  CANDLES_CONTROLLER_MARKS,
  DISCLOSURES_CONTROLLER_RECENT,
  INVESTORS_CONTROLLER_TRADING,
  PRICES_CONTROLLER_INDICATOR,
  PRICES_CONTROLLER_MARKS,
  PRICES_CONTROLLER_PRICE,
  type CandlesControllerMarksParams,
  type PricesControllerIndicatorParams,
  type PricesControllerMarksParams,
} from "@/queries/generated"

export type ChipSymbol = CandlesControllerMarksParams["symbol"]
export type IndicatorSymbol = PricesControllerIndicatorParams["symbol"]

function quoteQuery<T, E>(
  key: string[],
  request: () => ResultAsync<{ body: { data: T } }, E>
) {
  return queryOptions<T, E>({
    queryKey: ["semiconductor", ...key],
    queryFn: () =>
      request().match(
        (response) => response.body.data,
        (failure) => {
          throw failure
        }
      ),
    retry: false,
    refetchOnWindowFocus: false,
    throwOnError: false,
  })
}

export const priceQuery = (symbol: string) =>
  quoteQuery(["price", symbol], () => PRICES_CONTROLLER_PRICE({ symbol }))
export const indicatorQuery = (symbol: IndicatorSymbol) =>
  quoteQuery(["indicator", symbol], () =>
    PRICES_CONTROLLER_INDICATOR({ symbol })
  )
export const marksQuery = (source: PricesControllerMarksParams["source"]) =>
  quoteQuery(["marks", source], () => PRICES_CONTROLLER_MARKS({ source }))
export const markChartQuery = (symbol: ChipSymbol) =>
  quoteQuery(["markChart", symbol], () => CANDLES_CONTROLLER_MARKS({ symbol }))
export const intradayQuery = (symbol: ChipSymbol, date: string) =>
  quoteQuery(["intraday", symbol, date], () =>
    CANDLES_CONTROLLER_INTRADAY({ symbol, date })
  )
export const investorsQuery = (symbol: ChipSymbol) =>
  quoteQuery(["investors", symbol], () =>
    INVESTORS_CONTROLLER_TRADING({ symbol })
  )
export const disclosuresQuery = (symbol: ChipSymbol) =>
  quoteQuery(["disclosures", symbol], () =>
    DISCLOSURES_CONTROLLER_RECENT({ symbol })
  )
