import { createZodDto } from "nestjs-zod"
import { marketStatusSchema, marketVenueParamSchema } from "./markets.schema"

export class MarketVenueParamDto extends createZodDto(marketVenueParamSchema) {}

export class MarketStatusDto extends createZodDto(marketStatusSchema) {}
