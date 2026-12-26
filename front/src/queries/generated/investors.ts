import { ApiSchemaError, ApiUnexpectedStatusError, api } from "../api"
import { ResultAsync, err, ok, type Result } from "neverthrow"
import {
  InvestorsControllerTradingResponse200Schema,
  type InvestorsControllerTradingResponse200,
  InvestorsControllerTradingResponse404Schema,
  type InvestorsControllerTradingResponse404,
  InvestorsControllerTradingResponse502Schema,
  type InvestorsControllerTradingResponse502,
  InvestorsControllerTradingResponse504Schema,
  type InvestorsControllerTradingResponse504,
} from "./schemas"

export type InvestorsControllerTradingParams = {
  symbol: string
}

export type InvestorsControllerTradingSuccess = {
  status: 200
  body: InvestorsControllerTradingResponse200
}

export type InvestorsControllerTradingFailure =
  | { status: 404; body: InvestorsControllerTradingResponse404 }
  | { status: 502; body: InvestorsControllerTradingResponse502 }
  | { status: 504; body: InvestorsControllerTradingResponse504 }

/**
 * @example
 * ```ts
 * await INVESTORS_CONTROLLER_TRADING({
 *   symbol: "005930"
 * })
 * ```
 */
export function INVESTORS_CONTROLLER_TRADING(
  params: InvestorsControllerTradingParams
): ResultAsync<
  InvestorsControllerTradingSuccess,
  InvestorsControllerTradingFailure
> {
  return ResultAsync.fromSafePromise(
    (async (): Promise<
      Result<
        InvestorsControllerTradingSuccess,
        InvestorsControllerTradingFailure
      >
    > => {
      const response = await api.get("investors", {
        searchParams: {
          symbol: params.symbol,
        },
      })
      const body: unknown = await response.json()

      switch (response.status) {
        case 200: {
          const result =
            InvestorsControllerTradingResponse200Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "InvestorsControllerTradingResponse200Schema",
              body,
              zodError: result.error,
            })
          }

          const value: InvestorsControllerTradingSuccess = {
            status: 200,
            body: result.data,
          }

          return ok(value)
        }
        case 404: {
          const result =
            InvestorsControllerTradingResponse404Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "InvestorsControllerTradingResponse404Schema",
              body,
              zodError: result.error,
            })
          }

          const value: InvestorsControllerTradingFailure = {
            status: 404,
            body: result.data,
          }

          return err(value)
        }
        case 502: {
          const result =
            InvestorsControllerTradingResponse502Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "InvestorsControllerTradingResponse502Schema",
              body,
              zodError: result.error,
            })
          }

          const value: InvestorsControllerTradingFailure = {
            status: 502,
            body: result.data,
          }

          return err(value)
        }
        case 504: {
          const result =
            InvestorsControllerTradingResponse504Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "InvestorsControllerTradingResponse504Schema",
              body,
              zodError: result.error,
            })
          }

          const value: InvestorsControllerTradingFailure = {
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
