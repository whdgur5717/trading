import { Injectable } from "@nestjs/common"
import { KRX_SCHEDULE, NXT_SCHEDULE } from "./schedule/ko"
import { US_SCHEDULE } from "./schedule/us"
import {
  resolveTradingState,
  type TradingSchedule,
  type TradingState,
  type TradingVenue,
} from "./session"

const schedules: Record<TradingVenue, TradingSchedule> = {
  KRX: KRX_SCHEDULE,
  NXT: NXT_SCHEDULE,
  US: US_SCHEDULE,
}

@Injectable()
export class MarketsService {
  getStatus(venue: TradingVenue): TradingState {
    return resolveTradingState(schedules[venue], new Date())
  }
}
