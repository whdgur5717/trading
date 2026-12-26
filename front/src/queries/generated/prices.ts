import { ApiSchemaError, ApiUnexpectedStatusError, api } from "../api"
import { ResultAsync, err, ok, type Result } from "neverthrow"
import {
  PricesControllerIndicatorResponse200Schema,
  type PricesControllerIndicatorResponse200,
  PricesControllerIndicatorResponse404Schema,
  type PricesControllerIndicatorResponse404,
  PricesControllerIndicatorResponse502Schema,
  type PricesControllerIndicatorResponse502,
  PricesControllerIndicatorResponse504Schema,
  type PricesControllerIndicatorResponse504,
  PricesControllerMarksResponse200Schema,
  type PricesControllerMarksResponse200,
  PricesControllerMarksResponse502Schema,
  type PricesControllerMarksResponse502,
  PricesControllerMarksResponse504Schema,
  type PricesControllerMarksResponse504,
  PricesControllerPriceResponse200Schema,
  type PricesControllerPriceResponse200,
  PricesControllerPriceResponse404Schema,
  type PricesControllerPriceResponse404,
  PricesControllerPriceResponse502Schema,
  type PricesControllerPriceResponse502,
  PricesControllerPriceResponse504Schema,
  type PricesControllerPriceResponse504,
} from "./schemas"

export type PricesControllerIndicatorParams = {
  symbol:
    | "KOSPI"
    | "KOSPI200_NIGHT"
    | "USDKRW"
    | "SOX"
    | "NQ"
    | "NVDA"
    | "MU"
    | "TSM"
    | "SOXX"
    | "SKHY"
}

export type PricesControllerIndicatorSuccess = {
  status: 200
  body: PricesControllerIndicatorResponse200
}

export type PricesControllerIndicatorFailure =
  | { status: 404; body: PricesControllerIndicatorResponse404 }
  | { status: 502; body: PricesControllerIndicatorResponse502 }
  | { status: 504; body: PricesControllerIndicatorResponse504 }

/**
 * @example
 * ```ts
 * await PRICES_CONTROLLER_INDICATOR({
 *   symbol: "USDKRW"
 * })
 * ```
 */
export function PRICES_CONTROLLER_INDICATOR(
  params: PricesControllerIndicatorParams
): ResultAsync<
  PricesControllerIndicatorSuccess,
  PricesControllerIndicatorFailure
> {
  return ResultAsync.fromSafePromise(
    (async (): Promise<
      Result<PricesControllerIndicatorSuccess, PricesControllerIndicatorFailure>
    > => {
      const response = await api.get("prices/indicator", {
        searchParams: {
          symbol: params.symbol,
        },
      })
      const body: unknown = await response.json()

      switch (response.status) {
        case 200: {
          const result =
            PricesControllerIndicatorResponse200Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "PricesControllerIndicatorResponse200Schema",
              body,
              zodError: result.error,
            })
          }

          const value: PricesControllerIndicatorSuccess = {
            status: 200,
            body: result.data,
          }

          return ok(value)
        }
        case 404: {
          const result =
            PricesControllerIndicatorResponse404Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "PricesControllerIndicatorResponse404Schema",
              body,
              zodError: result.error,
            })
          }

          const value: PricesControllerIndicatorFailure = {
            status: 404,
            body: result.data,
          }

          return err(value)
        }
        case 502: {
          const result =
            PricesControllerIndicatorResponse502Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "PricesControllerIndicatorResponse502Schema",
              body,
              zodError: result.error,
            })
          }

          const value: PricesControllerIndicatorFailure = {
            status: 502,
            body: result.data,
          }

          return err(value)
        }
        case 504: {
          const result =
            PricesControllerIndicatorResponse504Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "PricesControllerIndicatorResponse504Schema",
              body,
              zodError: result.error,
            })
          }

          const value: PricesControllerIndicatorFailure = {
            status: 504,
            body: result.data,
          }

          return err(value)
        }
      }

      throw new ApiUnexpectedStatusError(response.status, body)
    })()
  ).andThen((result) => result)
}

export type PricesControllerMarksParams = {
  source: "binance" | "hyperliquid"
}

export type PricesControllerMarksSuccess = {
  status: 200
  body: PricesControllerMarksResponse200
}

export type PricesControllerMarksFailure =
  | { status: 502; body: PricesControllerMarksResponse502 }
  | { status: 504; body: PricesControllerMarksResponse504 }

/**
 * @example
 * ```ts
 * await PRICES_CONTROLLER_MARKS({
 *   source: "binance"
 * })
 * ```
 */
export function PRICES_CONTROLLER_MARKS(
  params: PricesControllerMarksParams
): ResultAsync<PricesControllerMarksSuccess, PricesControllerMarksFailure> {
  return ResultAsync.fromSafePromise(
    (async (): Promise<
      Result<PricesControllerMarksSuccess, PricesControllerMarksFailure>
    > => {
      const response = await api.get("prices/marks", {
        searchParams: {
          source: params.source,
        },
      })
      const body: unknown = await response.json()

      switch (response.status) {
        case 200: {
          const result = PricesControllerMarksResponse200Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "PricesControllerMarksResponse200Schema",
              body,
              zodError: result.error,
            })
          }

          const value: PricesControllerMarksSuccess = {
            status: 200,
            body: result.data,
          }

          return ok(value)
        }
        case 502: {
          const result = PricesControllerMarksResponse502Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "PricesControllerMarksResponse502Schema",
              body,
              zodError: result.error,
            })
          }

          const value: PricesControllerMarksFailure = {
            status: 502,
            body: result.data,
          }

          return err(value)
        }
        case 504: {
          const result = PricesControllerMarksResponse504Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "PricesControllerMarksResponse504Schema",
              body,
              zodError: result.error,
            })
          }

          const value: PricesControllerMarksFailure = {
            status: 504,
            body: result.data,
          }

          return err(value)
        }
      }

      throw new ApiUnexpectedStatusError(response.status, body)
    })()
  ).andThen((result) => result)
}

export type PricesControllerPriceParams = {
  symbol: string
}

export type PricesControllerPriceSuccess = {
  status: 200
  body: PricesControllerPriceResponse200
}

export type PricesControllerPriceFailure =
  | { status: 404; body: PricesControllerPriceResponse404 }
  | { status: 502; body: PricesControllerPriceResponse502 }
  | { status: 504; body: PricesControllerPriceResponse504 }

/**
 * @example
 * ```ts
 * await PRICES_CONTROLLER_PRICE({
 *   symbol: "005930"
 * })
 * ```
 */
export function PRICES_CONTROLLER_PRICE(
  params: PricesControllerPriceParams
): ResultAsync<PricesControllerPriceSuccess, PricesControllerPriceFailure> {
  return ResultAsync.fromSafePromise(
    (async (): Promise<
      Result<PricesControllerPriceSuccess, PricesControllerPriceFailure>
    > => {
      const response = await api.get("prices", {
        searchParams: {
          symbol: params.symbol,
        },
      })
      const body: unknown = await response.json()

      switch (response.status) {
        case 200: {
          const result = PricesControllerPriceResponse200Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "PricesControllerPriceResponse200Schema",
              body,
              zodError: result.error,
            })
          }

          const value: PricesControllerPriceSuccess = {
            status: 200,
            body: result.data,
          }

          return ok(value)
        }
        case 404: {
          const result = PricesControllerPriceResponse404Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "PricesControllerPriceResponse404Schema",
              body,
              zodError: result.error,
            })
          }

          const value: PricesControllerPriceFailure = {
            status: 404,
            body: result.data,
          }

          return err(value)
        }
        case 502: {
          const result = PricesControllerPriceResponse502Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "PricesControllerPriceResponse502Schema",
              body,
              zodError: result.error,
            })
          }

          const value: PricesControllerPriceFailure = {
            status: 502,
            body: result.data,
          }

          return err(value)
        }
        case 504: {
          const result = PricesControllerPriceResponse504Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "PricesControllerPriceResponse504Schema",
              body,
              zodError: result.error,
            })
          }

          const value: PricesControllerPriceFailure = {
            status: 504,
            body: result.data,
          }

          return err(value)
        }
      }

      throw new ApiUnexpectedStatusError(response.status, body)
    })()
  ).andThen((result) => result)
}
