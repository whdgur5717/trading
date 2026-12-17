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
    [10000, 3, 1000, 13000, 30],
    [9000, 3, 0, 12000, 33.33],
    [2500, 0, 2500, 2500, 0],
  ])(
    "투자금 %i원으로 살 수 있는 온주와 잔액을 평가한다",
    (budget, quantity, remainingCash, currentValue, profitRate) => {
      expect(
        calculatePurchase(3000, 4000, { mode: "budget", budget })
      ).toMatchObject({
        quantity,
        result: { remainingCash, currentValue, profitRate },
      })
    }
  )
})
