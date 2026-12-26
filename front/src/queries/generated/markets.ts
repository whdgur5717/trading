import { ApiSchemaError, ApiUnexpectedStatusError, api } from "../api"
import { ResultAsync, ok, type Result } from "neverthrow"
import {
  MarketsControllerGetStatusResponse200Schema,
  type MarketsControllerGetStatusResponse200,
} from "./schemas"

export type MarketsControllerGetStatusParams = {
  venue: "KRX" | "NXT" | "US"
}

export type MarketsControllerGetStatusSuccess = {
  status: 200
  body: MarketsControllerGetStatusResponse200
}

export type MarketsControllerGetStatusFailure = never

/**
 * @example
 * ```ts
 * await MARKETS_CONTROLLER_GET_STATUS({
 *   venue: "NXT"
 * })
 * ```
 */
export function MARKETS_CONTROLLER_GET_STATUS(
  params: MarketsControllerGetStatusParams
): ResultAsync<
  MarketsControllerGetStatusSuccess,
  MarketsControllerGetStatusFailure
> {
  return ResultAsync.fromSafePromise(
    (async (): Promise<
      Result<
        MarketsControllerGetStatusSuccess,
        MarketsControllerGetStatusFailure
      >
    > => {
      const response = await api.get(
        `markets/${encodeURIComponent(String(params.venue))}/status`,
        {}
      )
      const body: unknown = await response.json()

      switch (response.status) {
        case 200: {
          const result =
            MarketsControllerGetStatusResponse200Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "MarketsControllerGetStatusResponse200Schema",
              body,
              zodError: result.error,
            })
          }

          const value: MarketsControllerGetStatusSuccess = {
            status: 200,
            body: result.data,
          }

          return ok(value)
        }
      }

      throw new ApiUnexpectedStatusError(response.status, body)
    })()
  ).andThen((result) => result)
}
