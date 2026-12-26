import type { SessionHours, TradingSchedule } from "../session"

const beforeRegular: SessionHours[] = [
  {
    type: "DAY_MARKET",
    startsPreviousDay: true,
    startTime: "21:00:00",
    endTime: "04:00:00",
  },
  { type: "PRE_MARKET", startTime: "04:00:00", endTime: "09:30:00" },
]

const earlyClose: SessionHours[] = [
  ...beforeRegular,
  { type: "REGULAR", startTime: "09:30:00", endTime: "13:00:00" },
  { type: "AFTER_MARKET", startTime: "13:00:00", endTime: "17:00:00" },
]

export const US_SCHEDULE: TradingSchedule = {
  venue: "US",
  default: [
    ...beforeRegular,
    { type: "REGULAR", startTime: "09:30:00", endTime: "16:00:00" },
    { type: "AFTER_MARKET", startTime: "16:00:00", endTime: "20:00:00" },
  ],
  overrides: {
    "2026-01-01": [],
    "2026-01-19": [],
    "2026-02-16": [],
    "2026-04-03": [],
    "2026-05-25": [],
    "2026-06-19": [],
    "2026-07-03": [],
    "2026-09-07": [],
    "2026-11-26": [],
    "2026-11-27": earlyClose,
    "2026-12-24": earlyClose,
    "2026-12-25": [],
    "2027-01-01": [],
    "2027-01-18": [],
    "2027-02-15": [],
    "2027-03-26": [],
    "2027-05-31": [],
    "2027-06-18": [],
    "2027-07-05": [],
    "2027-09-06": [],
    "2027-11-25": [],
    "2027-11-26": earlyClose,
    "2027-12-24": [],
    "2028-01-17": [],
    "2028-02-21": [],
    "2028-04-14": [],
    "2028-05-29": [],
    "2028-06-19": [],
    "2028-07-03": earlyClose,
    "2028-07-04": [],
    "2028-09-04": [],
    "2028-11-23": [],
    "2028-11-24": earlyClose,
    "2028-12-25": [],
  },
}
