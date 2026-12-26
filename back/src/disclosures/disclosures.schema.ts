import { z } from "zod"

export const disclosuresQuerySchema = z.object({
  symbol: z
    .string()
    .regex(/^[A-Z0-9]{1,9}$/)
    .meta({ description: "Listed stock symbol", example: "005930" }),
})

export const disclosureSchema = z.strictObject({
  receiptNo: z.string().min(1),
  reportName: z.string().min(1),
  receiptDate: z.string().regex(/^\d{8}$/),
})

export type Disclosure = z.infer<typeof disclosureSchema>
