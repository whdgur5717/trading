import { Temporal } from "@js-temporal/polyfill"
import { maxBy, minBy, uniq } from "es-toolkit"

export type TradingVenue = "KRX" | "NXT" | "US"

export type SessionType =
  | "PRE_MARKET"
  | "PRE_ACCEPTANCE"
  | "PRE_CLOSING_PRICE"
  | "OPENING_AUCTION"
  | "REGULAR"
  | "CLOSING_AUCTION"
  | "POST_CLOSING_PRICE"
  | "AFTER_MARKET"
  | "AFTER_MARKET_OPENING_AUCTION"
  | "AFTER_MARKET_CLOSING"
  | "DAY_MARKET"

export type TradingStatus =
  | "장전시간외종가"
  | "시가단일가"
  | "데이마켓"
  | "데이마켓종료"
  | "프리마켓"
  | "프리마켓종료"
  | "정규장"
  | "정규장종료"
  | "종가단일가"
  | "애프터마켓시가단일가"
  | "애프터마켓"
  | "애프터마켓종료"
  | "장후시간외종가"
  | "장마감"

export type SessionHours = {
  type: SessionType
  startsPreviousDay?: boolean
  startTime: string
  endTime: string
}

export type TradingSchedule = {
  venue: TradingVenue
  default: SessionHours[]
  overrides: Partial<Record<string, SessionHours[]>>
}

export type Session = {
  type: SessionType
  startAt: Date
  endAt: Date
}

export type SessionState =
  | { kind: "OPEN"; activeSessions: Session[] }
  | { kind: "BREAK"; previous: Session; next: Session }
  | { kind: "CLOSED"; isHoliday: boolean }

export type TradingState = {
  kind: SessionState["kind"]
  statuses: TradingStatus[]
  isHoliday: boolean
}

const venueTimeZones: Record<TradingVenue, "Asia/Seoul" | "America/New_York"> =
  {
    KRX: "Asia/Seoul",
    NXT: "Asia/Seoul",
    US: "America/New_York",
  }

export function getSessionHours(
  schedule: TradingSchedule,
  tradingDate: string | Temporal.PlainDate
) {
  const date = Temporal.PlainDate.from(tradingDate)
  return (
    schedule.overrides[date.toString()] ??
    (date.dayOfWeek > 5 ? [] : schedule.default)
  )
}

export function createSessions(
  schedule: TradingSchedule,
  date: Temporal.PlainDate
): Session[] {
  const timeZone = venueTimeZones[schedule.venue]
  return getSessionHours(schedule, date).map(
    ({ type, startTime, endTime, startsPreviousDay }) => {
      const startDate = startsPreviousDay ? date.subtract({ days: 1 }) : date
      const start = startDate.toZonedDateTime({
        timeZone,
        plainTime: startTime,
      })
      const end = date.toZonedDateTime({ timeZone, plainTime: endTime })

      return {
        type,
        startAt: new Date(start.epochMilliseconds),
        endAt: new Date(end.epochMilliseconds),
      }
    }
  )
}

export function resolveSessions(sessions: Session[], at: Date): SessionState {
  const activeSessions = sessions.filter(
    ({ startAt, endAt }) => startAt <= at && at < endAt
  )
  if (activeSessions.length) return { kind: "OPEN", activeSessions }

  const previous = maxBy(
    sessions.filter(({ endAt }) => endAt <= at),
    ({ endAt }) => endAt.getTime()
  )
  const next = minBy(
    sessions.filter(({ startAt }) => at < startAt),
    ({ startAt }) => startAt.getTime()
  )

  return previous && next
    ? { kind: "BREAK", previous, next }
    : { kind: "CLOSED", isHoliday: sessions.length === 0 }
}

export function toTradingState(
  venue: TradingVenue,
  state: SessionState
): TradingState {
  const { kind } = state
  if (kind === "CLOSED") {
    return { kind, statuses: ["장마감"], isHoliday: state.isHoliday }
  }

  const statuses: Record<
    SessionType,
    { OPEN: TradingStatus | null; BREAK?: TradingStatus | null }
  > = {
    PRE_MARKET: {
      OPEN: "프리마켓",
      BREAK: venue === "NXT" ? "프리마켓종료" : null,
    },
    PRE_ACCEPTANCE: { OPEN: venue === "KRX" ? "장마감" : null },
    PRE_CLOSING_PRICE: { OPEN: "장전시간외종가" },
    OPENING_AUCTION: { OPEN: "시가단일가" },
    REGULAR: {
      OPEN: "정규장",
      BREAK: venue === "NXT" ? "정규장종료" : null,
    },
    CLOSING_AUCTION: { OPEN: "종가단일가" },
    POST_CLOSING_PRICE: { OPEN: "장후시간외종가" },
    AFTER_MARKET: { OPEN: "애프터마켓" },
    AFTER_MARKET_OPENING_AUCTION: { OPEN: "애프터마켓시가단일가" },
    AFTER_MARKET_CLOSING: { OPEN: "애프터마켓종료" },
    DAY_MARKET: {
      OPEN: "데이마켓",
      BREAK: venue === "US" ? "데이마켓종료" : null,
    },
  }

  const sessions = kind === "OPEN" ? state.activeSessions : [state.previous]
  return {
    kind,
    statuses: uniq(sessions.flatMap(({ type }) => statuses[type][kind] ?? [])),
    isHoliday: false,
  }
}

export function resolveTradingState(
  schedule: TradingSchedule,
  at: Date
): TradingState {
  const today = Temporal.Instant.fromEpochMilliseconds(at.getTime())
    .toZonedDateTimeISO(venueTimeZones[schedule.venue])
    .toPlainDate()
  const tomorrow = today.add({ days: 1 })

  const current = resolveSessions(createSessions(schedule, today), at)
  const next = resolveSessions(createSessions(schedule, tomorrow), at)
  return toTradingState(schedule.venue, next.kind === "OPEN" ? next : current)
}
