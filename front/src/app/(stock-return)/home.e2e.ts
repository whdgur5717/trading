import type { Page } from "@playwright/test"
import { expect, test } from "next/experimental/testmode/playwright"

async function recordEvents(page: Page) {
  await page.addInitScript(() => {
    window.gtag = (_, name, params) =>
      console.info("GA4", name, JSON.stringify(params))
  })
  const events: string[] = []
  page.on("console", (message) => {
    if (message.text().startsWith("GA4 ")) events.push(message.text())
  })
  return events
}

async function selectStockAndDate(page: Page) {
  await page.goto("/")

  const stock = page.getByRole("combobox", { name: "종목" })
  await stock.click()
  await expect(
    page.getByRole("button", { name: "삼성전자", exact: true })
  ).toBeVisible()
  await stock.fill("삼성전자")
  await page
    .getByRole("option")
    .filter({ hasText: "삼성전자" })
    .filter({ hasText: "005930" })
    .click()

  await page.getByRole("button", { name: /날짜 선택/ }).click()
  await page.getByRole("combobox", { name: "표시 연도" }).click()
  await page.getByRole("option", { name: "2024년", exact: true }).click()
  await page.getByRole("combobox", { name: "표시 월" }).click()
  await page.getByRole("option", { name: "6월", exact: true }).click()
  await page
    .locator('button[data-year="2024"][data-month="6"][data-day="3"]')
    .click()
}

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

  const events = await recordEvents(page)
  await selectStockAndDate(page)

  await page.getByRole("spinbutton", { name: "수량" }).fill("10")
  await page.getByRole("button", { name: "계산하기", exact: true }).click()

  const error = page.getByRole("region", { name: "결과 오류" })

  await expect(error).toBeVisible()
  expect(events.join()).not.toContain("calculation_complete")
  await expect(
    error.getByRole("button", { name: "다시 시도하기", exact: true })
  ).toBeVisible()
  await expect(
    error.getByRole("link", { name: "처음으로 돌아가기", exact: true })
  ).toHaveAttribute("href", "/")
})

test("투자금액을 입력해 소수점 수량과 평가액을 확인한다", async ({ page }) => {
  const events = await recordEvents(page)
  await selectStockAndDate(page)

  await page.getByRole("button", { name: "투자금액", exact: true }).click()
  await page.getByRole("spinbutton", { name: "투자금액" }).fill("10000")
  await page.getByRole("button", { name: "계산하기", exact: true }).click()
  await expect(page).toHaveURL(/budget=10000/)
  await expect(page).toHaveTitle(
    "2024년 6월 3일 삼성전자에 1만원 넣었다면? | 이때살걸"
  )
  await expect(page.getByText(/^0\.\d{1,4}주$/)).toBeVisible()
  await expect(page.getByText("현재 평가액")).toBeVisible()
  await expect(page.getByText("남은 현금")).toHaveCount(0)
  await expect
    .poll(() => events.filter((e) => e.includes("calculation_complete")))
    .toHaveLength(1)
  expect(events.join()).not.toContain("10000")
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async () => {
        throw new DOMException("cancel", "AbortError")
      },
    })
  })
  const share = page.getByRole("button", { name: "결과 공유하기" })
  await share.click()
  expect(events.join()).not.toContain("GA4 share")
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined })
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (url: string) => {
          if (url !== location.href) throw Error("공유 주소 불일치")
        },
      },
    })
  })
  await share.click()
  await expect(page.getByText("링크를 복사했어요")).toBeVisible()
  expect(events.join()).toContain("copy_link")
})

test("메인 질문에서 해당 종목과 날짜의 100만원 투자 결과로 이동한다", async ({
  page,
}) => {
  const events = await recordEvents(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto("/")
  const questions = page.locator('a[href^="/result?"]')
  await expect(questions).toHaveCount(12)
  const active = questions.filter({ visible: true })
  await expect(active).toHaveCount(1)
  await expect(active).toHaveCSS("text-align", "center")
  await expect(questions.nth(1)).toBeHidden()
  await expect(page.getByText("현재 평가액")).toHaveCount(0)
  await expect(active).toContainText("4만전자 때", { timeout: 7500 })
  await expect(active.locator("..")).toHaveCSS("opacity", "1")
  await active.hover()
  await expect(active.locator("..")).toHaveCSS("animation-play-state", "paused")
  await active.click()
  await expect(page).toHaveURL(
    "/result?code=005930&buyDate=2024-11-14&budget=1000000"
  )
  await expect(page).toHaveTitle(
    "4만전자 때 삼성전자에 100만원 넣었다면? | 이때살걸"
  )
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    await page.title()
  )
  await expect(page.getByText("현재 평가액")).toBeVisible()
  expect(events.join()).toContain("moment_click")
  expect(events.join()).not.toContain("calculation_complete")
})
