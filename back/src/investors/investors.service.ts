import { Injectable } from "@nestjs/common"
import { ResultAsync } from "neverthrow"
import { ExternalService } from "../external/external.service"
import { StocksService } from "../stocks/stocks.service"

@Injectable()
export class InvestorsService {
  constructor(
    private readonly stocks: StocksService,
    private readonly external: ExternalService
  ) {}

  trading(symbol: string) {
    return this.stocks.getBySymbol(symbol).asyncAndThen(({ quotationMarket }) =>
      ResultAsync.fromSafePromise(
        this.external.investorTrading({ symbol, quotationMarket })
      )
        .andThen((result) => result)
        .map((rows) =>
          rows
            .filter(
              (row) =>
                row.foreignNetQuantity !== null ||
                row.institutionalNetQuantity !== null
            )
            .slice(0, 5)
        )
    )
  }
}
