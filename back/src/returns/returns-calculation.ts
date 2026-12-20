export type PurchaseInput =
  | { mode: "quantity"; quantity: number }
  | { mode: "budget"; budget: number }

export function calculatePurchase(
  buyPrice: number,
  currentPrice: number,
  input: PurchaseInput
) {
  const quantity =
    input.mode === "quantity" ? input.quantity : input.budget / buyPrice
  const buyAmount = input.mode === "budget" ? input.budget : buyPrice * quantity
  const currentValue =
    input.mode === "budget"
      ? Math.round((input.budget * currentPrice) / buyPrice)
      : currentPrice * quantity
  const profit = currentValue - buyAmount
  const profitRate =
    buyPrice === 0
      ? 0
      : Number((((currentPrice - buyPrice) / buyPrice) * 100).toFixed(2))

  return {
    quantity,
    result: {
      buyAmount,
      currentValue,
      ...(input.mode === "budget" ? { remainingCash: 0 } : {}),
      profit,
      profitRate,
    },
  }
}
