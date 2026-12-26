import { ApiSchemaError, ApiUnexpectedStatusError, api } from "../api"
import { ResultAsync, err, ok, type Result } from "neverthrow"
import {
  DisclosuresControllerRecentResponse200Schema,
  type DisclosuresControllerRecentResponse200,
  DisclosuresControllerRecentResponse404Schema,
  type DisclosuresControllerRecentResponse404,
  DisclosuresControllerRecentResponse502Schema,
  type DisclosuresControllerRecentResponse502,
  DisclosuresControllerRecentResponse504Schema,
  type DisclosuresControllerRecentResponse504,
} from "./schemas"

export type DisclosuresControllerRecentParams = {
  symbol: string
}

export type DisclosuresControllerRecentSuccess = {
  status: 200
  body: DisclosuresControllerRecentResponse200
}

export type DisclosuresControllerRecentFailure =
  | { status: 404; body: DisclosuresControllerRecentResponse404 }
  | { status: 502; body: DisclosuresControllerRecentResponse502 }
  | { status: 504; body: DisclosuresControllerRecentResponse504 }

/**
 * @example
 * ```ts
 * await DISCLOSURES_CONTROLLER_RECENT({
 *   symbol: "005930"
 * })
 * ```
 */
export function DISCLOSURES_CONTROLLER_RECENT(
  params: DisclosuresControllerRecentParams
): ResultAsync<
  DisclosuresControllerRecentSuccess,
  DisclosuresControllerRecentFailure
> {
  return ResultAsync.fromSafePromise(
    (async (): Promise<
      Result<
        DisclosuresControllerRecentSuccess,
        DisclosuresControllerRecentFailure
      >
    > => {
      const response = await api.get("disclosures", {
        searchParams: {
          symbol: params.symbol,
        },
      })
      const body: unknown = await response.json()

      switch (response.status) {
        case 200: {
          const result =
            DisclosuresControllerRecentResponse200Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "DisclosuresControllerRecentResponse200Schema",
              body,
              zodError: result.error,
            })
          }

          const value: DisclosuresControllerRecentSuccess = {
            status: 200,
            body: result.data,
          }

          return ok(value)
        }
        case 404: {
          const result =
            DisclosuresControllerRecentResponse404Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "DisclosuresControllerRecentResponse404Schema",
              body,
              zodError: result.error,
            })
          }

          const value: DisclosuresControllerRecentFailure = {
            status: 404,
            body: result.data,
          }

          return err(value)
        }
        case 502: {
          const result =
            DisclosuresControllerRecentResponse502Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "DisclosuresControllerRecentResponse502Schema",
              body,
              zodError: result.error,
            })
          }

          const value: DisclosuresControllerRecentFailure = {
            status: 502,
            body: result.data,
          }

          return err(value)
        }
        case 504: {
          const result =
            DisclosuresControllerRecentResponse504Schema.safeParse(body)

          if (!result.success) {
            throw new ApiSchemaError({
              status: response.status,
              schemaName: "DisclosuresControllerRecentResponse504Schema",
              body,
              zodError: result.error,
            })
          }

          const value: DisclosuresControllerRecentFailure = {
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
