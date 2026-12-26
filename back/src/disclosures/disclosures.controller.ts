import { Controller, Get, Query, UseInterceptors } from "@nestjs/common"
import { ApiResponseInterceptor } from "../common/api/response"
import { DisclosuresQueryDto } from "./disclosures.dto"
import { DisclosuresService } from "./disclosures.service"

@UseInterceptors(ApiResponseInterceptor)
@Controller("disclosures")
export class DisclosuresController {
  constructor(private readonly disclosures: DisclosuresService) {}

  @Get()
  recent(@Query() query: DisclosuresQueryDto) {
    return this.disclosures.recent(query.symbol)
  }
}
