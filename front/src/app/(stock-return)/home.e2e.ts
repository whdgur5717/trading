import type { Page } from "@playwright/test"
import { expect, test } from "next/experimental/testmode/playwright"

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

test.beforeEach(async ({ page, baseURL }) => {
  // 자동화 방문은 외부 분석 서비스로 전송하지 않는다.
  await page.route(
    (url) => url.origin !== baseURL,
    (route) => route.abort()
  )
})

test("투자금액을 입력해 소수점 수량과 평가액을 확인한다", async ({ page }) => {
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
})

test("메인 질문에서 해당 종목과 날짜의 100만원 투자 결과로 이동한다", async ({
  page,
}) => {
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
})
