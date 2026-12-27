import { backendHeaders } from "@/server/backend-headers"
import { captureException } from "@sentry/core"
import ky from "ky"
import type { ZodError } from "zod"

const internal =
  typeof window === "undefined" && process.env.TRADING_ECS === "1"
export const apiBaseUrl = internal
  ? process.env.API_BASE_URL!
  : typeof window === "undefined"
    ? `${process.env.APP_ORIGIN}/api`
    : "/api"

type ApiSchemaErrorParams = {
  status: number
  schemaName: string
  body: unknown
  zodError: ZodError
}

export class ApiSchemaError extends Error {
  readonly status: number
  readonly schemaName: string
  readonly body: unknown
  readonly zodError: ZodError

  constructor({ status, schemaName, body, zodError }: ApiSchemaErrorParams) {
    super(`API response schema mismatch: ${schemaName}`)
    this.name = "ApiSchemaError"
    this.status = status
    this.schemaName = schemaName
    this.body = body
    this.zodError = zodError
  }
}

export class ApiUnexpectedStatusError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown
  ) {
    super(`Unexpected response status: ${status}`)
    this.name = "ApiUnexpectedStatusError"
  }
}

export const api = ky.create({
  prefix: apiBaseUrl,
  throwHttpErrors: false,
  ...(internal && {
    redirect: "error" as const,
  }),
  hooks: {
    beforeRequest: [
      async ({ request }) => {
        if (typeof window !== "undefined" || !internal) return
        const { headers } = await import("next/headers")
        const upstream = backendHeaders(
          await headers(),
          process.env.BACKEND_SERVICE_TOKEN!
        )
        upstream.forEach((value, key) => request.headers.set(key, value))
      },
    ],
    afterResponse: [
      ({ request, response }) => {
        if (response.status >= 500) {
          const { pathname } = new URL(request.url)

          captureException(
            new Error(
              `API request failed: ${request.method} ${pathname} returned ${response.status}`
            ),
            {
              tags: {
                apiPath: pathname,
                method: request.method,
                status: response.status,
              },
            }
          )
        }
      },
    ],
  },
})
