import { readFile } from "node:fs/promises"
import { NestFactory } from "@nestjs/core"
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import { configureApp } from "../../src/bootstrap/app-bootstrap"
import { MockModule } from "../../src/mock/mock.module"
import { MockRuntime } from "../../src/mock/mock.runtime"

const jsonContentType = "application/json"
const sseContentType = "text/event-stream"
const methods = ["get", "post", "put", "patch", "delete"]
const responseContentTypes = [jsonContentType, sseContentType]
const openApiUrl = new URL(
  "../../../packages/api-client/openapi.json",
  import.meta.url
)

const openapi = JSON.parse(await readFile(openApiUrl, "utf8"))
const requestCases = openApiRequestCases(openapi)

let app
let appUrl

beforeAll(async () => {
  app = await NestFactory.create(MockModule, { logger: false })
  configureApp(app)

  await app.listen(0, "127.0.0.1")
  appUrl = await app.getUrl()
}, 30_000)

afterEach(() => {
  app?.get(MockRuntime).reset()
})

afterAll(async () => {
  await app?.close()
})

function openApiRequestCases(document) {
  return Object.entries(document.paths).flatMap(([path, pathItem]) =>
    methods.flatMap((method) => {
      if (path === "/health") {
        return []
      }

      const operation = pathItem[method]

      if (!operation) {
        return []
      }

      const response = operation.responses["200"]

      if (!response || "$ref" in response) {
        return []
      }

      const contentType = responseContentTypes.find(
        (candidate) => response.content?.[candidate]
      )

      if (!contentType) {
        return []
      }

      const extension = operation["x-test"]
      const metadata =
        extension && typeof extension === "object" ? extension : {}
      const target = requestTarget(path, operation.parameters ?? [], metadata)

      return [
        {
          contentType,
          expected: metadata.expect ?? {},
          method: method.toUpperCase(),
          name: `${method.toUpperCase()} ${path}`,
          path: target.path,
          query: target.query,
        },
      ]
    })
  )
}

function requestTarget(path, parameters, metadata) {
  const query = new URLSearchParams()
  let resolvedPath = path

  for (const parameter of parameters) {
    if ("$ref" in parameter) {
      throw new Error(`OpenAPI parameter reference is not supported: ${path}`)
    }

    const value = exampleValue(parameter, metadata.request ?? {})
    if (value === undefined) continue

    if (parameter.in === "path") {
      resolvedPath = resolvedPath.replace(
        `{${parameter.name}}`,
        encodeURIComponent(String(value))
      )
      continue
    }

    if (parameter.in === "query") {
      query.set(parameter.name, String(value))
    }
  }

  return {
    path: resolvedPath,
    query: query.toString(),
  }
}

function exampleValue(parameter, requestOverride) {
  const schema = parameter.schema
  const candidates = [
    requestOverride[parameter.in]?.[parameter.name],
    parameter.example,
    schema && !("$ref" in schema) ? schema.example : undefined,
    schema && !("$ref" in schema) ? schema.default : undefined,
    schema && !("$ref" in schema) ? schema.const : undefined,
  ]
  const value = candidates.find((candidate) => candidate !== undefined)

  if (value === undefined && parameter.required) {
    throw new Error(`OpenAPI parameter example is missing: ${parameter.name}`)
  }

  return value
}

function urlFor(requestCase) {
  const url = new URL(requestCase.path, appUrl)
  url.search = requestCase.query

  return url
}

async function fetchJsonRequest(requestCase) {
  const response = await fetch(urlFor(requestCase), {
    method: requestCase.method,
  })
  const body = await response.json()

  return { body, response }
}

async function fetchSseRequest(requestCase) {
  const controller = new AbortController()
  const timeoutMs = requestCase.expected.timeoutMs ?? 3_000
  const timeout = setTimeout(() => controller.abort(), Number(timeoutMs))

  try {
    const response = await fetch(urlFor(requestCase), {
      headers: {
        accept: sseContentType,
      },
      method: requestCase.method,
      signal: controller.signal,
    })

    const expectedEvents = requestCase.expected.events
    const eventCount = Number(
      requestCase.expected.stopAfterEvents ?? expectedEvents?.length ?? 1
    )
    const events = await readSseEvents(response, eventCount)

    return { eventCount, events, response }
  } finally {
    clearTimeout(timeout)
    controller.abort()
  }
}

async function readSseEvents(response, count) {
  if (!response.body) {
    throw new Error("SSE response body is missing")
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  const events = []
  let buffer = ""

  try {
    while (events.length < count) {
      const chunk = await reader.read()

      if (chunk.done) {
        break
      }

      buffer += decoder.decode(chunk.value, { stream: true })

      while (events.length < count) {
        const frame = takeSseFrame(buffer)

        if (!frame) {
          break
        }

        buffer = frame.rest
        events.push(parseSseFrame(frame.value))
      }
    }
  } finally {
    await reader.cancel()
  }

  return events
}

function takeSseFrame(buffer) {
  const index = buffer.indexOf("\n\n")

  if (index < 0) {
    return null
  }

  return {
    rest: buffer.slice(index + 2),
    value: buffer.slice(0, index),
  }
}

function parseSseFrame(frame) {
  const event = {}
  const data = []

  for (const line of frame.split("\n")) {
    const separator = line.indexOf(":")

    if (separator < 0) {
      continue
    }

    const field = line.slice(0, separator)
    const value = line.slice(separator + 1).trimStart()

    if (field === "event") {
      event.event = value
    }

    if (field === "data") {
      data.push(value)
    }
  }

  return {
    ...event,
    data: parseSseData(data.join("\n")),
  }
}

function parseSseData(value) {
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

describe("OpenAPI API requests", () => {
  for (const requestCase of requestCases) {
    it(requestCase.name, async () => {
      if (requestCase.contentType === jsonContentType) {
        const { body, response } = await fetchJsonRequest(requestCase)

        expect(response.status, requestCase.name).toBe(200)

        if (requestCase.expected.body !== undefined) {
          expect(body).toEqual(requestCase.expected.body)
          return
        }

        expect(body).toEqual(expect.objectContaining({ success: true }))
        return
      }

      const { eventCount, events, response } =
        await fetchSseRequest(requestCase)

      expect(response.status, requestCase.name).toBe(200)
      expect(response.headers.get("content-type")).toContain(sseContentType)

      if (requestCase.expected.events !== undefined) {
        expect(events).toEqual(requestCase.expected.events)
        return
      }

      expect(events).toHaveLength(eventCount)
      expect(events[0]).toEqual(
        expect.objectContaining({
          data: expect.anything(),
          event: expect.any(String),
        })
      )
    })
  }
})

describe("거래소별 장 상태 조회", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("넥스트레이드 프리마켓이 끝난 뒤에도 한국거래소의 시가 단일가는 진행 중이다", async () => {
    vi.setSystemTime(new Date("2026-12-23T08:55:00+09:00"))
    const krx = await fetch(appUrl + "/markets/KRX/status")
    const nxt = await fetch(appUrl + "/markets/NXT/status")

    expect(krx.status).toBe(200)
    expect(await krx.json()).toEqual({
      success: true,
      data: { kind: "OPEN", statuses: ["시가단일가"], isHoliday: false },
    })
    expect(nxt.status).toBe(200)
    expect(await nxt.json()).toEqual({
      success: true,
      data: { kind: "BREAK", statuses: ["프리마켓종료"], isHoliday: false },
    })
  })

  it("국내장이 마감된 뒤 자정이 지나면 연말 휴장일로 바뀐다", async () => {
    vi.setSystemTime(new Date("2026-12-30T23:59:59+09:00"))
    const before = await fetch(appUrl + "/markets/KRX/status")
    expect(await before.json()).toEqual({
      success: true,
      data: { kind: "CLOSED", statuses: ["장마감"], isHoliday: false },
    })

    vi.setSystemTime(new Date("2026-12-31T00:00:00+09:00"))
    const after = await fetch(appUrl + "/markets/KRX/status")
    expect(await after.json()).toEqual({
      success: true,
      data: { kind: "CLOSED", statuses: ["장마감"], isHoliday: true },
    })
  })

  it("국내 연말 휴장일에는 두 거래소 모두 장마감이고 미국 데이마켓은 열린다", async () => {
    vi.setSystemTime(new Date("2026-12-31T12:00:00+09:00"))
    for (const venue of ["KRX", "NXT"]) {
      const response = await fetch(appUrl + `/markets/${venue}/status`)
      expect(await response.json()).toEqual({
        success: true,
        data: { kind: "CLOSED", statuses: ["장마감"], isHoliday: true },
      })
    }

    const us = await fetch(appUrl + "/markets/US/status")
    expect(await us.json()).toEqual({
      success: true,
      data: { kind: "OPEN", statuses: ["데이마켓"], isHoliday: false },
    })
  })

  it("미국 프리마켓이 끝난 뒤 다시 조회하면 정규장으로 바뀐다", async () => {
    vi.setSystemTime(new Date("2026-12-28T23:29:59+09:00"))
    const before = await fetch(appUrl + "/markets/US/status")
    expect(await before.json()).toEqual({
      success: true,
      data: { kind: "OPEN", statuses: ["프리마켓"], isHoliday: false },
    })

    vi.setSystemTime(new Date("2026-12-28T23:30:00+09:00"))
    const after = await fetch(appUrl + "/markets/US/status")
    expect(await after.json()).toEqual({
      success: true,
      data: { kind: "OPEN", statuses: ["정규장"], isHoliday: false },
    })
  })

  it("지원하지 않는 거래소를 조회하면 잘못된 요청으로 안내한다", async () => {
    const response = await fetch(appUrl + "/markets/UNKNOWN/status")

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      success: false,
      error: { type: "common.invalid_request", status: 400 },
    })
  })
})

describe("투자금액 조회", () => {
  it.each(["/returns", "/returns/chart"])(
    "%s에서 투자금 전액을 소수점 매수한다",
    async (path) => {
      const base = appUrl + path + "?symbol=005930&buyDate=2026-05-17"
      const response = await fetch(base + "&budget=1000000")
      expect(response.status).toBe(200)
      const { data } = await response.json()
      const price = Number(data.buy.price)
      expect(data.buy.quantity).toBe(1000000 / price)
      expect(data.result.buyAmount).toBe(1000000)
      expect(data.result.remainingCash).toBe(0)
      expect(data.result.currentValue).toBe(
        Math.round((1000000 * Number(data.current.currentPrice)) / price)
      )
      for (const invalid of [
        "",
        "&quantity=1&budget=100",
        "&budget=0",
        "&budget=1.5",
      ]) {
        expect((await fetch(base + invalid)).status).toBe(400)
      }
    }
  )
})
