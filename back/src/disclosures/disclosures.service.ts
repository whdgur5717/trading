import { Injectable } from "@nestjs/common"
import { err, type Result } from "neverthrow"
import type { ExternalError } from "../external/error"
import { ExternalService } from "../external/external.service"
import type { Disclosure } from "./disclosures.schema"

@Injectable()
export class DisclosuresService {
  constructor(private readonly external: ExternalService) {}

  async recent(symbol: string): Promise<Result<Disclosure[], ExternalError>> {
    const code = this.external.corpCode(symbol)
    if (code.isErr()) return err(code.error)
    const day = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      dateStyle: "short",
    })
    const now = Date.now()
    const beginDate = day.format(now - 30 * 86_400_000).replaceAll("-", "")
    const endDate = day.format(now).replaceAll("-", "")
    const result = await this.external.disclosures({
      corpCode: code.value,
      beginDate,
      endDate,
    })
    return result.map((reports) =>
      reports
        .filter(
          (report) =>
            report.corpCode === code.value &&
            report.receiptDate >= beginDate &&
            report.receiptDate <= endDate
        )
        .sort((a, b) => b.receiptDate.localeCompare(a.receiptDate))
        .slice(0, 2)
        .map(({ receiptNo, reportName, receiptDate }) => ({
          receiptNo,
          reportName,
          receiptDate,
        }))
    )
  }
}
