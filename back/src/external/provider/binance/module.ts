import { Module } from "@nestjs/common"
import { HttpRequestModule } from "../../../common/http/httpRequest.module"
import { BinanceRestClient } from "./rest/client"

@Module({
  imports: [HttpRequestModule],
  providers: [BinanceRestClient],
  exports: [BinanceRestClient],
})
export class BinanceModule {}
