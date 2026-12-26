import { Injectable } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { mapValues } from "es-toolkit"
import type { z } from "zod"
import { BinanceErrorResponse, rest } from "#generated/binance/rest/api"
import { HttpRequestProvider } from "../../../../common/http/httpRequest.provider"
import type { MarkPriceCandlesQuery } from "../../../schema"
import { publicRequest } from "../../public-request"
import {
  binanceSymbols,
  markPriceCandlesMapper,
  markPricesMapper,
} from "./schema"

@Injectable()
export class BinanceRestClient {
  constructor(
    private readonly http: HttpRequestProvider,
    private readonly config: ConfigService
  ) {}

  markPrices() {
    return publicRequest(
      this.http,
      {
        ...this.options,
        api: rest.binanceMarkPrice,
      },
      markPricesMapper
    )
  }

  markPriceCandles(query: MarkPriceCandlesQuery) {
    const api = rest.binanceMarkPriceKlines
    const params = {
      symbol: binanceSymbols[query.symbol],
      interval: query.interval,
      startTime: query.startTimeMs,
      endTime: query.endTimeMs,
    } satisfies z.input<typeof api.request.query>
    return publicRequest(
      this.http,
      {
        ...this.options,
        api,
        query: mapValues(params, String),
      },
      markPriceCandlesMapper
    )
  }

  private get options() {
    return {
      provider: "binance" as const,
      baseUrl: this.config.getOrThrow<string>("BINANCE_REST_BASE_URL"),
      errorCode: (body: unknown) =>
        BinanceErrorResponse.safeParse(body).data?.code.toString(),
    }
  }
}
