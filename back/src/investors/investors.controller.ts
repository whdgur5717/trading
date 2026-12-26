import { Controller, Get, Query, UseInterceptors } from "@nestjs/common"
import { ApiResponseInterceptor } from "../common/api/response"
import { InvestorsQueryDto } from "./investors.dto"
import { InvestorsService } from "./investors.service"

@UseInterceptors(ApiResponseInterceptor)
@Controller("investors")
export class InvestorsController {
  constructor(private readonly investors: InvestorsService) {}

  @Get()
  trading(@Query() query: InvestorsQueryDto) {
    return this.investors.trading(query.symbol)
  }
}
