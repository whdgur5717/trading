import { ApiSchemaError, ApiUnexpectedStatusError, api } from "../api"
import { ResultAsync, err, ok, type Result } from "neverthrow"
import {
  CandlesControllerIntradayResponse200Schema,
  type CandlesControllerIntradayResponse200,
  CandlesControllerIntradayResponse404Schema,
  type CandlesControllerIntradayResponse404,
  CandlesControllerIntradayResponse502Schema,
  type CandlesControllerIntradayResponse502,
  CandlesControllerIntradayResponse504Schema,
  type CandlesControllerIntradayResponse504,
  CandlesControllerMarksResponse200Schema,
  type CandlesControllerMarksResponse200,
  CandlesControllerMarksResponse502Schema,
  type CandlesControllerMarksResponse502,
  CandlesControllerMarksResponse504Schema,
  type CandlesControllerMarksResponse504,
  CandlesControllerCandlesResponse200Schema,
  type CandlesControllerCandlesResponse200,
  CandlesControllerCandlesResponse404Schema,
  type CandlesControllerCandlesResponse404,
  CandlesControllerCandlesResponse502Schema,
  type CandlesControllerCandlesResponse502,
  CandlesControllerCandlesResponse504Schema,
  type CandlesControllerCandlesResponse504,
} from "./schemas"

export type CandlesControllerIntradayParams = {
  symbol: string
  date: string
}

export type CandlesControllerIntradaySuccess = {
  status: 200
  body: CandlesControllerIntradayResponse200
}

export type CandlesControllerIntradayFailure =
  | { status: 404; body: CandlesControllerIntradayResponse404 }
  | { status: 502; body: CandlesControllerIntradayResponse502 }
  | { status: 504; body: CandlesControllerIntradayResponse504 }

/**
 * @example
 * ```ts
 * await CANDLES_CONTROLLER_INTRADAY({
 *   symbol: "005930",
 *   date: "2026-05-07"
 * })
 * ```
 */
export function CANDLES_CONTROLLER_INTRADAY(
  params: CandlesControllerIntradayParams
): ResultAsync<
  CandlesControllerIntradaySuccess,
  CandlesControllerIntradayFailure
> {
  return ResultAsync.fromSafePromise(
    (async (): Promise<
      Result<CandlesControllerIntradaySuccess, CandlesControllerIntradayFailure>
    > => {
      const response = await api.get("candles/intraday", {
        searchParams: {
          symbol: params.symbol,
          date: params.date,
        },
      })
      const body: unknown = await response.json()

      switch (response.status) {
        case 200: {
          const result =
            CandlesControllerIntradayResponse200Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "CandlesControllerIntradayResponse200Schema",
              body,
              zodError: result.error,
            })
          }

          const value: CandlesControllerIntradaySuccess = {
            status: 200,
            body: result.data,
          }

          return ok(value)
        }
        case 404: {
          const result =
            CandlesControllerIntradayResponse404Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "CandlesControllerIntradayResponse404Schema",
              body,
              zodError: result.error,
            })
          }

          const value: CandlesControllerIntradayFailure = {
            status: 404,
            body: result.data,
          }

          return err(value)
        }
        case 502: {
          const result =
            CandlesControllerIntradayResponse502Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "CandlesControllerIntradayResponse502Schema",
              body,
              zodError: result.error,
            })
          }

          const value: CandlesControllerIntradayFailure = {
            status: 502,
            body: result.data,
          }

          return err(value)
        }
        case 504: {
          const result =
            CandlesControllerIntradayResponse504Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "CandlesControllerIntradayResponse504Schema",
              body,
              zodError: result.error,
            })
          }

          const value: CandlesControllerIntradayFailure = {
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

export type CandlesControllerMarksParams = {
  symbol: "005930" | "000660"
}

export type CandlesControllerMarksSuccess = {
  status: 200
  body: CandlesControllerMarksResponse200
}

export type CandlesControllerMarksFailure =
  | { status: 502; body: CandlesControllerMarksResponse502 }
  | { status: 504; body: CandlesControllerMarksResponse504 }

/**
 * @example
 * ```ts
 * await CANDLES_CONTROLLER_MARKS({
 *   symbol: "005930"
 * })
 * ```
 */
export function CANDLES_CONTROLLER_MARKS(
  params: CandlesControllerMarksParams
): ResultAsync<CandlesControllerMarksSuccess, CandlesControllerMarksFailure> {
  return ResultAsync.fromSafePromise(
    (async (): Promise<
      Result<CandlesControllerMarksSuccess, CandlesControllerMarksFailure>
    > => {
      const response = await api.get("candles/marks", {
        searchParams: {
          symbol: params.symbol,
        },
      })
      const body: unknown = await response.json()

      switch (response.status) {
        case 200: {
          const result = CandlesControllerMarksResponse200Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "CandlesControllerMarksResponse200Schema",
              body,
              zodError: result.error,
            })
          }

          const value: CandlesControllerMarksSuccess = {
            status: 200,
            body: result.data,
          }

          return ok(value)
        }
        case 502: {
          const result = CandlesControllerMarksResponse502Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "CandlesControllerMarksResponse502Schema",
              body,
              zodError: result.error,
            })
          }

          const value: CandlesControllerMarksFailure = {
            status: 502,
            body: result.data,
          }

          return err(value)
        }
        case 504: {
          const result = CandlesControllerMarksResponse504Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "CandlesControllerMarksResponse504Schema",
              body,
              zodError: result.error,
            })
          }

          const value: CandlesControllerMarksFailure = {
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

export type CandlesControllerCandlesParams = {
  symbol: string
  interval: "1d"
  count?: number
  before?: string
}

export type CandlesControllerCandlesSuccess = {
  status: 200
  body: CandlesControllerCandlesResponse200
}

export type CandlesControllerCandlesFailure =
  | { status: 404; body: CandlesControllerCandlesResponse404 }
  | { status: 502; body: CandlesControllerCandlesResponse502 }
  | { status: 504; body: CandlesControllerCandlesResponse504 }

/**
 * @example
 * ```ts
 * await CANDLES_CONTROLLER_CANDLES({
 *   symbol: "005930",
 *   interval: "1d",
 *   count: 100,
 *   before: "2026-05-17"
 * })
 * ```
 */
export function CANDLES_CONTROLLER_CANDLES(
  params: CandlesControllerCandlesParams
): ResultAsync<
  CandlesControllerCandlesSuccess,
  CandlesControllerCandlesFailure
> {
  return ResultAsync.fromSafePromise(
    (async (): Promise<
      Result<CandlesControllerCandlesSuccess, CandlesControllerCandlesFailure>
    > => {
      const response = await api.get("candles", {
        searchParams: {
          symbol: params.symbol,
          interval: params.interval,
          count: params.count,
          before: params.before,
        },
      })
      const body: unknown = await response.json()

      switch (response.status) {
        case 200: {
          const result =
            CandlesControllerCandlesResponse200Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "CandlesControllerCandlesResponse200Schema",
              body,
              zodError: result.error,
            })
          }

          const value: CandlesControllerCandlesSuccess = {
            status: 200,
            body: result.data,
          }

          return ok(value)
        }
        case 404: {
          const result =
            CandlesControllerCandlesResponse404Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "CandlesControllerCandlesResponse404Schema",
              body,
              zodError: result.error,
            })
          }

          const value: CandlesControllerCandlesFailure = {
            status: 404,
            body: result.data,
          }

          return err(value)
        }
        case 502: {
          const result =
            CandlesControllerCandlesResponse502Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "CandlesControllerCandlesResponse502Schema",
              body,
              zodError: result.error,
            })
          }

          const value: CandlesControllerCandlesFailure = {
            status: 502,
            body: result.data,
          }

          return err(value)
        }
        case 504: {
          const result =
            CandlesControllerCandlesResponse504Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "CandlesControllerCandlesResponse504Schema",
              body,
              zodError: result.error,
            })
          }

          const value: CandlesControllerCandlesFailure = {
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
