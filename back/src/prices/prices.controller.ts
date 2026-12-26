import { Controller, Get, Query, UseInterceptors } from "@nestjs/common"
import { ApiResponseInterceptor } from "../common/api/response"
import { PriceQueryDto, IndicatorQueryDto, MarksQueryDto } from "./prices.dto"
import { PricesService } from "./prices.service"

@UseInterceptors(ApiResponseInterceptor)
@Controller("prices")
export class PricesController {
  constructor(private readonly pricesService: PricesService) {}

  @Get("indicator")
  indicator(@Query() query: IndicatorQueryDto) {
    return this.pricesService.getIndicator(query.symbol)
  }

  @Get("marks")
  marks(@Query() query: MarksQueryDto) {
    return this.pricesService.getMarks(query.source)
  }

  @Get()
  price(@Query() query: PriceQueryDto) {
    return this.pricesService.getPrice(query.symbol)
  }
}
