import { NestFactory } from "@nestjs/core"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { configureApp } from "../../src/bootstrap/app-bootstrap"
import { ServiceGuard } from "../../src/bootstrap/service.guard"
import { MockModule } from "../../src/mock/mock.module"

const token = "a".repeat(48)
let app: NestExpressApplication
let url: string

beforeAll(async () => {
  app = await NestFactory.create<NestExpressApplication>(MockModule, {
    logger: false,
  })
  configureApp(app)
  app.useGlobalGuards(new ServiceGuard(token))
  await app.listen(0, "127.0.0.1")
  url = await app.getUrl()
}, 30_000)

afterAll(async () => {
  await app?.close()
})

describe("백엔드 서비스 인증", () => {
  it("인증 키를 설정하지 않으면 서버를 시작할 수 없다", () => {
    expect(() => new ServiceGuard(undefined)).toThrow("BACKEND_SERVICE_TOKEN")
  })

  it("서버 내부의 상태 확인은 인증 없이 허용한다", async () => {
    expect((await fetch(url + "/health")).status).toBe(200)
  })

  it.each(["/stocks/suggestion?q=삼성", "/realtime/stream?symbols=005930"])(
    "인증 없이 직접 요청하면 거부한다 (%s)",
    async (path) => {
      const response = await fetch(url + path)
      expect(response.status).toBe(403)
    }
  )

  it("다른 인증 키로 요청하면 거부한다", async () => {
    const response = await fetch(url + "/stocks/suggestion?q=삼성", {
      headers: { Authorization: "Bearer " + "b".repeat(48) },
    })
    expect(response.status).toBe(403)
  })

  it("프론트 서버가 인증한 종목 검색을 처리한다", async () => {
    const response = await fetch(url + "/stocks/suggestion?q=삼성", {
      headers: { Authorization: "Bearer " + token },
    })
    expect(response.status).toBe(200)
  })
})
