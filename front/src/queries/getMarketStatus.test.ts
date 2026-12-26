import { describe, expect, it } from "vitest"
import { getMarketStatusQueryOptions } from "./getMarketStatus"

describe("국내 장 상태 표시", () => {
  const { select } = getMarketStatusQueryOptions("KR")

  it("장전 시간외종가와 시가 단일가가 겹쳐도 프리마켓으로 표시한다", () => {
    expect(
      select?.([
        {
          kind: "OPEN",
          statuses: ["장전시간외종가", "시가단일가"],
          isHoliday: false,
        },
        { kind: "OPEN", statuses: ["프리마켓"], isHoliday: false },
      ])
    ).toBe("프리마켓")
  })

  it("넥스트레이드 프리마켓이 끝난 오전 8시 55분에도 국내 표시는 프리마켓이다", () => {
    expect(
      select?.([
        { kind: "OPEN", statuses: ["시가단일가"], isHoliday: false },
        { kind: "BREAK", statuses: ["프리마켓종료"], isHoliday: false },
      ])
    ).toBe("프리마켓")
  })

  it("한국거래소가 개장하면 넥스트레이드가 열리기 전에도 정규장으로 바뀐다", () => {
    expect(
      select?.([
        { kind: "OPEN", statuses: ["정규장"], isHoliday: false },
        { kind: "BREAK", statuses: ["프리마켓종료"], isHoliday: false },
      ])
    ).toBe("정규장")
  })

  it("한국거래소에서 종가를 정하는 동안은 정규장으로 표시한다", () => {
    expect(
      select?.([
        { kind: "OPEN", statuses: ["종가단일가"], isHoliday: false },
        { kind: "BREAK", statuses: ["정규장종료"], isHoliday: false },
      ])
    ).toBe("정규장")
  })

  it("장후 시간외종가와 애프터마켓 시가 단일가는 애프터마켓으로 묶어 표시한다", () => {
    expect(
      select?.([
        { kind: "BREAK", statuses: [], isHoliday: false },
        {
          kind: "OPEN",
          statuses: ["애프터마켓시가단일가", "장후시간외종가"],
          isHoliday: false,
        },
      ])
    ).toBe("애프터마켓")
  })
})

describe("미국 장 상태 표시", () => {
  const { select } = getMarketStatusQueryOptions("US")

  it.each(["데이마켓", "프리마켓", "정규장", "애프터마켓"] as const)(
    "%s이 열려 있으면 해당 장의 이름을 그대로 표시한다",
    (status) => {
      expect(
        select?.([{ kind: "OPEN", statuses: [status], isHoliday: false }])
      ).toBe(status)
    }
  )

  it("거래가 끝난 날의 장 마감과 하루 종일 쉬는 휴장일을 구분한다", () => {
    expect(
      select?.([{ kind: "CLOSED", statuses: ["장마감"], isHoliday: false }])
    ).toBe("장 마감")
    expect(
      select?.([{ kind: "CLOSED", statuses: ["장마감"], isHoliday: true }])
    ).toBe("휴장일")
  })
})
