import { expect, test } from "next/experimental/testmode/playwright"

test("서버 오류가 발생하면 다시 시도할 수 있다", async ({ page, next }) => {
  next.onFetch((request) => {
    if (new URL(request.url).pathname !== "/api/returns/chart") return

    return Response.json(
      {
        success: false,
        error: {
          status: 502,
          type: "market.provider_unavailable",
          message: "Market data provider is unavailable",
          data: {
            provider: "kis",
            endpoint:
              "/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice",
            upstreamStatus: 502,
            upstreamCode: null,
          },
        },
      },
      { status: 502 }
    )
  })

  await page.goto("/result?code=005930&buyDate=2024-06-03&quantity=10")

  const error = page.getByRole("region", { name: "결과 오류" })

  await expect(error).toBeVisible()
  await expect(
    error.getByRole("button", { name: "다시 시도하기", exact: true })
  ).toBeVisible()
  await expect(
    error.getByRole("link", { name: "처음으로 돌아가기", exact: true })
  ).toHaveAttribute("href", "/")
})
