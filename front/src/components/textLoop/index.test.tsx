import { afterEach, expect, it } from "vitest"
import { cleanup, render } from "vitest-browser-react"

import { TextLoop } from "."

afterEach(async () => {
  await cleanup()
})

it("한 번에 링크 하나만 표시하고 포커스가 있으면 순환을 멈춘다", async () => {
  const screen = await render(
    <TextLoop>
      <a href="#first">첫째</a>
      <a href="#second">둘째</a>
    </TextLoop>
  )
  const [first, second] = screen.container.querySelectorAll("a")
  const animations = screen.container.getAnimations({ subtree: true })
  expect(animations).toHaveLength(2)
  await expect.element(first).toBeVisible()
  await expect.element(second).not.toBeVisible()
  second.focus()
  expect(document.activeElement).not.toBe(second)
  first.focus()
  await expect
    .poll(() => animations.map((a) => a.playState))
    .toEqual(["paused", "paused"])
  first.blur()
  for (const animation of animations) animation.currentTime = 3000
  await expect.element(second).toBeVisible()
  await expect.element(first).not.toBeVisible()
  for (const animation of animations) animation.currentTime = 5500
  await expect.element(first).toBeVisible()
  await expect.element(second).not.toBeVisible()
})

it("빈 목록은 숨기고 단일 항목은 그대로 표시한다", async () => {
  const screen = await render(<TextLoop>{[]}</TextLoop>)
  expect(screen.container.childElementCount).toBe(0)
  await screen.rerender(<TextLoop>하나</TextLoop>)
  await expect.element(screen.getByText("하나")).toBeVisible()
})
