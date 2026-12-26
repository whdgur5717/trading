import { createZodDto } from "nestjs-zod"
import { investorsQuerySchema, investorTradingSchema } from "./investors.schema"

export class InvestorsQueryDto extends createZodDto(investorsQuerySchema) {}

export class InvestorTradingDto extends createZodDto(investorTradingSchema) {}
