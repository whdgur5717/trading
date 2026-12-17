import {
  BadRequestException,
  Controller,
  Get,
  Query,
  UseInterceptors,
} from "@nestjs/common"
import { ApiResponseInterceptor } from "../common/api/response"
import { ReturnsQueryDto } from "./returns.dto"
import { ReturnsService } from "./returns.service"

import type { PurchaseInput } from "./returns-calculation"

function purchaseInput(query: ReturnsQueryDto): PurchaseInput {
  if (query.quantity !== undefined && query.budget === undefined) {
    return { mode: "quantity", quantity: query.quantity }
  }
  if (query.budget !== undefined && query.quantity === undefined) {
    return { mode: "budget", budget: query.budget }
  }
  throw new BadRequestException("Provide exactly one of quantity or budget")
}

@UseInterceptors(ApiResponseInterceptor)
@Controller("returns")
export class ReturnsController {
  constructor(private readonly returnsService: ReturnsService) {}

  @Get()
  calculate(@Query() query: ReturnsQueryDto) {
    return this.returnsService.calculate(
      query.symbol,
      query.buyDate,
      purchaseInput(query)
    )
  }

  @Get("chart")
  chart(@Query() query: ReturnsQueryDto) {
    return this.returnsService.chart(
      query.symbol,
      query.buyDate,
      purchaseInput(query)
    )
  }
}
