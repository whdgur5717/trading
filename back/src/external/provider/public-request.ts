import { err, ok, type Result } from "neverthrow"
import type { z } from "zod"
import {
  HttpRequestError,
  type HttpRequestProvider,
  type HttpResponse,
} from "../../common/http/httpRequest.provider"
import { externalErrors, type ExternalProviderError } from "../error"

interface PublicRequest {
  provider: "binance" | "hyperliquid" | "kis"
  baseUrl: string
  api: { method: "get" | "post"; path: string }
  query?: Record<string, string>
  body?: unknown
  responseType?: "arraybuffer"
  errorCode?: (data: unknown) => string | undefined
}

export async function publicRequest<T extends z.ZodType>(
  http: HttpRequestProvider,
  request: PublicRequest,
  mapper: T
): Promise<Result<z.output<T>, ExternalProviderError>> {
  const { provider, baseUrl, api, query, body } = request
  let response: HttpResponse
  try {
    response = await http.request({
      method: api.method,
      url: `${baseUrl}${api.path}`,
      query,
      body,
      responseType: request.responseType,
      validateStatus: (status) => status >= 200 && status < 300,
    })
  } catch (error) {
    if (!(error instanceof HttpRequestError)) throw error
    const failure =
      error.kind === "timeout"
        ? externalErrors.providerTimeout
        : externalErrors.providerUnavailable
    return err(
      failure({
        provider,
        endpoint: api.path,
        upstreamStatus: error.response?.status ?? null,
        upstreamCode:
          request.errorCode?.(error.response?.data) ?? error.code ?? null,
      })
    )
  }

  const parsed = mapper.safeParse(response.data)
  if (!parsed.success) {
    return err(
      externalErrors.providerInvalidResponse({
        provider,
        endpoint: api.path,
        upstreamStatus: response.status,
        upstreamCode: null,
      })
    )
  }
  return ok(parsed.data)
}
