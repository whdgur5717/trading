import { createZodDto } from "nestjs-zod"
import {
  candlesQuerySchema,
  candlesSchema,
  intradayQuerySchema,
  markCandlesQuerySchema,
  markCandleSchema,
  candleSchema,
} from "./candles.schema"

export class CandlesQueryDto extends createZodDto(candlesQuerySchema) {}

export class CandlesDto extends createZodDto(candlesSchema) {}

export class IntradayQueryDto extends createZodDto(intradayQuerySchema) {}
export class IntradayCandleDto extends createZodDto(candleSchema) {}
export class MarkCandlesQueryDto extends createZodDto(markCandlesQuerySchema) {}
export class MarkCandleDto extends createZodDto(markCandleSchema) {}
