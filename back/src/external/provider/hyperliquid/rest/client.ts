import { Injectable } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import type { z } from "zod"
import { rest } from "#generated/hyperliquid/rest/api"
import { HttpRequestProvider } from "../../../../common/http/httpRequest.provider"
import { publicRequest } from "../../public-request"
import { assetContextsMapper } from "./schema"

@Injectable()
export class HyperliquidRestClient {
  constructor(
    private readonly http: HttpRequestProvider,
    private readonly config: ConfigService
  ) {}

  assetContexts() {
    const api = rest.hyperliquidMetaAndAssetCtxs
    return publicRequest(
      this.http,
      {
        provider: "hyperliquid",
        baseUrl: this.config.getOrThrow<string>("HYPERLIQUID_REST_BASE_URL"),
        api,
        body: { type: "metaAndAssetCtxs", dex: "xyz" } satisfies z.input<
          typeof api.request.body
        >,
      },
      assetContextsMapper
    )
  }
}
