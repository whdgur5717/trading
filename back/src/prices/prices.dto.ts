import { createZodDto } from "nestjs-zod"
import {
  priceQuerySchema,
  priceSchema,
  indicatorQuerySchema,
  indicatorSchema,
  marksQuerySchema,
  markPriceSchema,
} from "./prices.schema"

export class PriceQueryDto extends createZodDto(priceQuerySchema) {}

export class PriceDto extends createZodDto(priceSchema) {}

export class IndicatorQueryDto extends createZodDto(indicatorQuerySchema) {}
export class IndicatorDto extends createZodDto(indicatorSchema) {}
export class MarksQueryDto extends createZodDto(marksQuerySchema) {}
export class MarkPriceDto extends createZodDto(markPriceSchema) {}
