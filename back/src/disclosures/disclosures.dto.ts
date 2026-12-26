import { createZodDto } from "nestjs-zod"
import { disclosureSchema, disclosuresQuerySchema } from "./disclosures.schema"

export class DisclosuresQueryDto extends createZodDto(disclosuresQuerySchema) {}

export class DisclosureDto extends createZodDto(disclosureSchema) {}
