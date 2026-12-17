export type PurchaseInput =
  | { mode: "quantity"; quantity: number }
  | { mode: "budget"; budget: number }

export function calculatePurchase(
  buyPrice: number,
  currentPrice: number,
  input: PurchaseInput
) {
  const quantity =
    input.mode === "quantity"
      ? input.quantity
      : Math.floor(input.budget / buyPrice)
  const buyAmount = buyPrice * quantity
  const principal = input.mode === "budget" ? input.budget : buyAmount
  const remainingCash = principal - buyAmount
  const currentValue = currentPrice * quantity + remainingCash
  const profit = currentValue - principal
  const profitRate =
    principal === 0 ? 0 : Number(((profit / principal) * 100).toFixed(2))

  return {
    quantity,
    result: {
      buyAmount,
      currentValue,
      ...(input.mode === "budget" ? { remainingCash } : {}),
      profit,
      profitRate,
    },
  }
}
