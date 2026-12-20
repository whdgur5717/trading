import { calculatePurchase } from "./returns-calculation"
import { describe, expect, it } from "vitest"

describe("calculateReturnResult", () => {
  it("calculates amounts, profit, and profit rate", () => {
    expect(
      calculatePurchase(78000, 271500, { mode: "quantity", quantity: 10 })
        .result
    ).toEqual({
      buyAmount: 780000,
      currentValue: 2715000,
      profit: 1935000,
      profitRate: 248.08,
    })
  })

  it("returns zero profit rate when buy amount is zero", () => {
    expect(
      calculatePurchase(0, 271500, { mode: "quantity", quantity: 10 }).result
    ).toMatchObject({
      buyAmount: 0,
      profitRate: 0,
    })
  })
})

describe("투자금액으로 수익률 계산", () => {
  it.each([
    [10000, 13333],
    [9000, 12000],
    [2500, 3333],
  ])("투자금 %i원 전액을 소수점 매수한다", (budget, currentValue) => {
    expect(calculatePurchase(3000, 4000, { mode: "budget", budget })).toEqual({
      quantity: budget / 3000,
      result: {
        buyAmount: budget,
        remainingCash: 0,
        currentValue,
        profit: currentValue - budget,
        profitRate: 33.33,
      },
    })
  })
})
