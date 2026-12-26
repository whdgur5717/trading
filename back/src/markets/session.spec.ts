import { describe, expect, it } from "vitest"
import { KRX_SCHEDULE, NXT_SCHEDULE } from "./schedule/ko"
import { US_SCHEDULE } from "./schedule/us"
import {
  resolveTradingState,
  type TradingSchedule,
  type TradingState,
  type TradingStatus,
} from "./session"

const krxAt = (time: string) =>
  resolveTradingState(KRX_SCHEDULE, new Date(`2026-12-23T${time}+09:00`))
const nxtAt = (time: string) =>
  resolveTradingState(NXT_SCHEDULE, new Date(`2026-12-23T${time}+09:00`))
const usAtKst = (dateTime: string) =>
  resolveTradingState(US_SCHEDULE, new Date(`${dateTime}+09:00`))

const closed = { kind: "CLOSED", statuses: ["장마감"], isHoliday: false }
const holiday = { kind: "CLOSED", statuses: ["장마감"], isHoliday: true }

function expectOpen(state: TradingState, ...statuses: TradingStatus[]) {
  expect(state.kind).toBe("OPEN")
  expect(state.isHoliday).toBe(false)
  expect(state.statuses.toSorted()).toEqual(statuses.toSorted())
}

describe("국내 장이 열리는 아침", () => {
  it("넥스트레이드가 사전 주문만 받는 동안에는 거래 중인 장이 없고 오전 8시부터 프리마켓이 열린다", () => {
    expect(nxtAt("07:59:49")).toEqual(closed)
    expect(nxtAt("07:59:50").statuses).toEqual([])
    expect(nxtAt("07:59:59").statuses).toEqual([])
    expectOpen(nxtAt("08:00"), "프리마켓")
  })

  it("한국거래소가 장전 거래를 시작하기 전에도 넥스트레이드에서는 프리마켓을 확인할 수 있다", () => {
    expectOpen(nxtAt("08:25"), "프리마켓")
    expect(krxAt("08:25").statuses).toEqual(["장마감"])
  })

  it("한국거래소에서 장전 시간외종가와 시가 단일가가 겹치면 두 거래를 모두 확인할 수 있다", () => {
    expectOpen(krxAt("08:30"), "장전시간외종가", "시가단일가")
    expectOpen(krxAt("08:39:59"), "장전시간외종가", "시가단일가")
  })

  it("장전 시간외종가 거래가 끝나면 한국거래소에는 시가 단일가만 남는다", () => {
    expectOpen(krxAt("08:40"), "시가단일가")
    expectOpen(krxAt("08:59:59"), "시가단일가")
  })

  it("넥스트레이드의 프리마켓이 끝난 뒤에도 한국거래소에서는 시가 단일가가 진행된다", () => {
    expectOpen(nxtAt("08:49:59"), "프리마켓")
    expect(nxtAt("08:50")).toEqual({
      kind: "BREAK",
      statuses: ["프리마켓종료"],
      isHoliday: false,
    })
    expect(nxtAt("08:55")).toEqual({
      kind: "BREAK",
      statuses: ["프리마켓종료"],
      isHoliday: false,
    })
    expectOpen(krxAt("08:55"), "시가단일가")
  })

  it("한국거래소가 개장한 뒤 30초가 지나야 넥스트레이드도 정규장으로 바뀐다", () => {
    expectOpen(krxAt("09:00"), "정규장")
    expect(nxtAt("09:00:29")).toEqual({
      kind: "BREAK",
      statuses: ["프리마켓종료"],
      isHoliday: false,
    })
    expectOpen(nxtAt("09:00:30"), "정규장")
  })
})

describe("국내 정규장이 끝나고 애프터마켓으로 넘어갈 때", () => {
  it("한국거래소에서 종가를 정하기 시작하면 넥스트레이드는 정규장 종료로 바뀐다", () => {
    expectOpen(krxAt("15:19:59"), "정규장")
    expectOpen(nxtAt("15:19:59"), "정규장")
    expectOpen(krxAt("15:20"), "종가단일가")
    expect(nxtAt("15:20")).toEqual({
      kind: "BREAK",
      statuses: ["정규장종료"],
      isHoliday: false,
    })
  })

  it("한국거래소는 종가가 결정된 뒤 10분간 쉬었다가 장후 시간외종가 거래를 시작한다", () => {
    expectOpen(krxAt("15:29:59"), "종가단일가")
    expect(krxAt("15:30")).toEqual({
      kind: "BREAK",
      statuses: [],
      isHoliday: false,
    })
    expect(krxAt("15:39:59")).toEqual({
      kind: "BREAK",
      statuses: [],
      isHoliday: false,
    })
    expectOpen(krxAt("15:40"), "장후시간외종가")
  })

  it("넥스트레이드에서는 애프터마켓 시가를 정하는 동안에도 장후 시간외종가 거래가 진행된다", () => {
    expectOpen(nxtAt("15:30"), "애프터마켓시가단일가", "장후시간외종가")
    expectOpen(nxtAt("15:39:59"), "애프터마켓시가단일가", "장후시간외종가")
  })

  it("넥스트레이드의 애프터마켓이 열려도 장후 시간외종가 거래는 오후 4시까지 이어진다", () => {
    expectOpen(nxtAt("15:40"), "애프터마켓", "장후시간외종가")
    expectOpen(nxtAt("15:59:59"), "애프터마켓", "장후시간외종가")
    expectOpen(nxtAt("16:00"), "애프터마켓")
  })

  it("한국거래소는 장후 시간외종가 거래가 끝나는 오후 4시에 애프터마켓을 연다", () => {
    expectOpen(krxAt("15:59:59"), "장후시간외종가")
    expectOpen(krxAt("16:00"), "애프터마켓")
  })

  it("오후 8시에 애프터마켓이 끝나면 두 거래소 모두 하루 거래를 마친다", () => {
    expectOpen(krxAt("19:59:59"), "애프터마켓")
    expectOpen(nxtAt("19:59:59"), "애프터마켓")
    expect(krxAt("20:00")).toEqual(closed)
    expect(nxtAt("20:00")).toEqual(closed)
  })
})

describe("한국 시각으로 보는 미국 증시", () => {
  it("월요일 국내 정규장 도중에 뉴욕 일요일 밤의 데이마켓이 열린다", () => {
    const monday = new Date("2026-12-28T11:00:00+09:00")
    expectOpen(resolveTradingState(KRX_SCHEDULE, monday), "정규장")
    expect(usAtKst("2026-12-28T10:59:59")).toEqual(holiday)
    expectOpen(resolveTradingState(US_SCHEDULE, monday), "데이마켓")
  })

  it("뉴욕에서 자정이 지나 날짜가 바뀌어도 진행 중인 데이마켓은 끊기지 않는다", () => {
    expectOpen(usAtKst("2026-12-28T13:59:59"), "데이마켓")
    expectOpen(usAtKst("2026-12-28T14:00"), "데이마켓")
  })

  it("미국 데이마켓이 끝나는 순간부터 프리마켓이 열려 있다", () => {
    expectOpen(usAtKst("2026-12-28T17:59:59"), "데이마켓")
    expectOpen(usAtKst("2026-12-28T18:00"), "프리마켓")
  })

  it("미국 정규장이 시작되기 직전까지는 프리마켓으로 조회된다", () => {
    expectOpen(usAtKst("2026-12-28T23:29:59"), "프리마켓")
    expectOpen(usAtKst("2026-12-28T23:30"), "정규장")
  })

  it("한국에서 날짜가 바뀌어도 미국 정규장은 이어지고 새벽에 애프터마켓으로 넘어간다", () => {
    expectOpen(usAtKst("2026-12-29T00:00"), "정규장")
    expectOpen(usAtKst("2026-12-29T05:59:59"), "정규장")
    expectOpen(usAtKst("2026-12-29T06:00"), "애프터마켓")
  })

  it("다음 날도 거래일이면 미국 애프터마켓 마감 한 시간 뒤에 데이마켓이 열린다", () => {
    expectOpen(usAtKst("2026-12-29T09:59:59"), "애프터마켓")
    expect(usAtKst("2026-12-29T10:00")).toEqual(closed)
    expect(usAtKst("2026-12-29T10:59:59")).toEqual(closed)
    expectOpen(usAtKst("2026-12-29T11:00"), "데이마켓")
  })

  it("미국 서머타임이 시작되면 한국 시각으로 프리마켓과 정규장이 한 시간씩 일찍 열린다", () => {
    expectOpen(usAtKst("2027-03-12T17:00"), "데이마켓")
    expectOpen(usAtKst("2027-03-12T22:30"), "프리마켓")
    expectOpen(usAtKst("2027-03-15T16:59:59"), "데이마켓")
    expectOpen(usAtKst("2027-03-15T17:00"), "프리마켓")
    expectOpen(usAtKst("2027-03-15T22:29:59"), "프리마켓")
    expectOpen(usAtKst("2027-03-15T22:30"), "정규장")
  })

  it("미국 서머타임이 끝나면 한국에서 정규장 시작을 한 시간 더 기다려야 한다", () => {
    expectOpen(usAtKst("2027-11-05T22:30"), "정규장")
    expectOpen(usAtKst("2027-11-08T22:30"), "프리마켓")
    expectOpen(usAtKst("2027-11-08T23:30"), "정규장")
  })
})

describe("평소와 다른 국내 거래 일정", () => {
  it.each([
    { holiday: "지방선거일", date: "2026-06-03" },
    { holiday: "제헌절", date: "2026-07-17" },
    { holiday: "성탄절", date: "2026-12-25" },
    { holiday: "새해 첫날", date: "2027-01-01" },
    { holiday: "설 연휴 대체공휴일", date: "2027-02-09" },
    { holiday: "노동절 대체공휴일", date: "2027-05-03" },
    { holiday: "추석과 개천절이 겹쳐 생긴 대체공휴일", date: "2028-10-05" },
  ])(
    "$holiday에는 한국거래소와 넥스트레이드 모두 장전부터 장후까지 쉰다",
    ({ date }) => {
      for (const time of ["08:35", "11:00", "17:00"]) {
        const now = new Date(`${date}T${time}+09:00`)
        expect(resolveTradingState(KRX_SCHEDULE, now)).toEqual(holiday)
        expect(resolveTradingState(NXT_SCHEDULE, now)).toEqual(holiday)
      }
    }
  )

  it("추석 연휴가 끝난 첫 거래일에는 두 거래소 모두 정규장을 다시 연다", () => {
    const afterChuseok = new Date("2026-09-28T11:00+09:00")
    expectOpen(resolveTradingState(KRX_SCHEDULE, afterChuseok), "정규장")
    expectOpen(resolveTradingState(NXT_SCHEDULE, afterChuseok), "정규장")
  })

  it("12월 31일이 일요일이면 직전 금요일에 연말 휴장하고 목요일까지 거래한다", () => {
    const thursday = new Date("2028-12-28T11:00+09:00")
    const friday = new Date("2028-12-29T11:00+09:00")
    for (const schedule of [KRX_SCHEDULE, NXT_SCHEDULE]) {
      expectOpen(resolveTradingState(schedule, thursday), "정규장")
      expect(resolveTradingState(schedule, friday)).toEqual(holiday)
    }
  })

  it("토요일에 특별 개장이 공지되면 공지된 시간에만 정규장이 열린다", () => {
    const schedule: TradingSchedule = {
      ...KRX_SCHEDULE,
      overrides: {
        "2026-12-26": [
          { type: "REGULAR", startTime: "10:00", endTime: "12:00" },
        ],
      },
    }

    const saturday = (time: string) =>
      resolveTradingState(schedule, new Date(`2026-12-26T${time}+09:00`))

    expect(saturday("09:59:59")).toEqual(closed)
    expectOpen(saturday("10:00"), "정규장")
    expect(saturday("12:00")).toEqual(closed)
  })
})

describe("주말과 미국 휴장일", () => {
  it("한국에서 토요일 새벽에 조회하면 국내장은 닫혀 있지만 미국 금요일 정규장은 계속된다", () => {
    const saturday = new Date("2027-07-10T03:00:00+09:00")
    expect(resolveTradingState(KRX_SCHEDULE, saturday)).toEqual(holiday)
    expectOpen(resolveTradingState(US_SCHEDULE, saturday), "정규장")
  })

  it("토요일에는 평소 국내 정규장과 미국 데이마켓이 겹치는 시간에도 세 시장이 모두 닫혀 있다", () => {
    const saturday = new Date("2027-07-10T11:00:00+09:00")
    expect(resolveTradingState(KRX_SCHEDULE, saturday)).toEqual(holiday)
    expect(resolveTradingState(NXT_SCHEDULE, saturday)).toEqual(holiday)
    expect(resolveTradingState(US_SCHEDULE, saturday)).toEqual(closed)
  })

  it("미국 금요일 애프터마켓이 끝나면 주말 동안 데이마켓도 열리지 않는다", () => {
    expectOpen(usAtKst("2027-07-10T08:59:59"), "애프터마켓")
    expect(usAtKst("2027-07-10T09:00")).toEqual(closed)
    expect(usAtKst("2027-07-11T13:00")).toEqual(holiday)
    expect(usAtKst("2027-07-12T09:59:59")).toEqual(holiday)
    expectOpen(usAtKst("2027-07-12T10:00"), "데이마켓")
  })

  it("미국에서 월요일이 휴장일이면 일요일 밤에 시작할 데이마켓도 열리지 않는다", () => {
    expect(usAtKst("2027-01-18T11:00")).toEqual(holiday)
    expect(usAtKst("2027-01-18T18:00")).toEqual(holiday)
    expect(usAtKst("2027-01-18T23:30")).toEqual(holiday)
  })

  it("미국 월요일 휴장일이 끝나기 전에도 화요일 거래를 위한 데이마켓은 열린다", () => {
    expect(usAtKst("2027-01-19T10:59:59")).toEqual(holiday)
    expectOpen(usAtKst("2027-01-19T11:00"), "데이마켓")
  })

  it("성탄절이 토요일이면 미국은 전날인 금요일에도 장을 열지 않는다", () => {
    expect(usAtKst("2027-12-24T11:00")).toEqual(closed)
    expect(usAtKst("2027-12-24T23:30")).toEqual(holiday)
  })

  it("한국에서 성탄절이 시작돼도 뉴욕의 성탄절 전날 거래는 단축 마감 시각까지 이어진다", () => {
    expectOpen(usAtKst("2026-12-25T00:00"), "정규장")
    expectOpen(usAtKst("2026-12-25T03:00"), "애프터마켓")
    expect(usAtKst("2026-12-25T07:00")).toEqual(closed)
    expect(usAtKst("2026-12-25T11:00")).toEqual(closed)
  })
})

describe("미국 증시가 평소보다 일찍 마감하는 날", () => {
  it.each([
    { occasion: "성탄절 전날", date: "2026-12-24", offset: "-05:00" },
    { occasion: "추수감사절 다음 날", date: "2027-11-26", offset: "-05:00" },
    { occasion: "독립기념일 전날", date: "2028-07-03", offset: "-04:00" },
  ])(
    "$occasion에는 뉴욕 오후 1시에 정규장이 끝나고 오후 5시에 애프터마켓까지 끝난다",
    ({ date, offset }) => {
      const inNewYork = (time: string) =>
        resolveTradingState(US_SCHEDULE, new Date(`${date}T${time}${offset}`))

      expectOpen(inNewYork("09:29:59"), "프리마켓")
      expectOpen(inNewYork("09:30"), "정규장")
      expectOpen(inNewYork("12:59:59"), "정규장")
      expectOpen(inNewYork("13:00"), "애프터마켓")
      expectOpen(inNewYork("16:59:59"), "애프터마켓")
      expect(inNewYork("17:00")).toEqual(closed)
    }
  )

  it("독립기념일 전날 단축장이 끝나면 휴일에 해당하는 데이마켓도 열리지 않는다", () => {
    expect(usAtKst("2028-07-04T10:00")).toEqual(closed)
    expect(usAtKst("2028-07-04T22:30")).toEqual(holiday)
  })
})
