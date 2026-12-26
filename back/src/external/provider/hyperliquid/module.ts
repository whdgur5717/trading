import { Module } from "@nestjs/common"
import { HttpRequestModule } from "../../../common/http/httpRequest.module"
import { HyperliquidRestClient } from "./rest/client"

@Module({
  imports: [HttpRequestModule],
  providers: [HyperliquidRestClient],
  exports: [HyperliquidRestClient],
})
export class HyperliquidModule {}
