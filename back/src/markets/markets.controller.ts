import { Controller, Get, Param, UseInterceptors } from "@nestjs/common"
import { ApiResponseInterceptor } from "../common/api/response"
import { MarketStatusDto, MarketVenueParamDto } from "./markets.dto"
import { MarketsService } from "./markets.service"

@UseInterceptors(ApiResponseInterceptor)
@Controller("markets")
export class MarketsController {
  constructor(private readonly marketsService: MarketsService) {}

  @Get(":venue/status")
  getStatus(@Param() params: MarketVenueParamDto): MarketStatusDto {
    return this.marketsService.getStatus(params.venue)
  }
}
