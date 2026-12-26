import { Module } from "@nestjs/common"
import { ExternalModule } from "../external/external.module"
import { StocksModule } from "../stocks/stocks.module"
import { InvestorsController } from "./investors.controller"
import { InvestorsService } from "./investors.service"

@Module({
  imports: [ExternalModule, StocksModule],
  controllers: [InvestorsController],
  providers: [InvestorsService],
})
export class InvestorsModule {}
