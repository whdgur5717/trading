import { Module } from "@nestjs/common"
import { ExternalService } from "./external.service"
import { BinanceModule } from "./provider/binance/module"
import { FscModule } from "./provider/fsc/module"
import { HyperliquidModule } from "./provider/hyperliquid/module"
import { KisModule } from "./provider/kis/module"
import { OpendartModule } from "./provider/opendart/module"

@Module({
  imports: [
    KisModule,
    FscModule,
    OpendartModule,
    BinanceModule,
    HyperliquidModule,
  ],
  providers: [ExternalService],
  exports: [ExternalService],
})
export class ExternalModule {}
