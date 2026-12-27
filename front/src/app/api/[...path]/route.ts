import { backendHeaders } from "@/server/backend-headers"
import type { NextRequest } from "next/server"

import {
  applyCloudflareAccessHeaders,
  deleteCloudflareAccessHeaders,
} from "@/server/cloudflare-access"
import { hasVisit } from "@/server/visit"

const browserRoutes = new Set(["stocks/suggestion", "realtime/stream"])

type RouteContext = {
  params: Promise<{
    path: string[]
  }>
}

async function proxy(request: NextRequest, context: RouteContext) {
  const { path } = await context.params
  if (process.env.TRADING_ECS === "1") {
    const route = path.join("/")
    if (path.length !== 2 || !browserRoutes.has(route)) {
      return new Response(null, { status: 404 })
    }
    if (request.method !== "GET") {
      return new Response(null, { status: 405, headers: { Allow: "GET" } })
    }
    if (!(await hasVisit(request))) return new Response(null, { status: 401 })
    if (
      request.headers.get("sec-fetch-site") !== "same-origin" ||
      request.headers.get("sec-fetch-mode") === "navigate"
    ) {
      return new Response(null, { status: 403 })
    }
    const token = process.env.BACKEND_SERVICE_TOKEN
    if (!token) return new Response(null, { status: 503 })

    // 브라우저의 쿠키와 인증 헤더는 내부 서비스에 전달하지 않는다.
    const url = new URL(
      `/${route}${request.nextUrl.search}`,
      process.env.API_BASE_URL
    )
    const response = await fetch(url, {
      headers: backendHeaders(request.headers, token),
      signal: request.signal,
      cache: "no-store",
      redirect: "error",
    })
    const headers = new Headers({ "Cache-Control": "private, no-store" })
    for (const name of ["content-type", "x-request-id", "retry-after"]) {
      const value = response.headers.get(name)
      if (value) headers.set(name, value)
    }
    return new Response(response.body, { status: response.status, headers })
  }

  const backendUrl = new URL(
    `/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`,
    process.env.API_BASE_URL
  )
  const headers = new Headers(request.headers)

  headers.delete("host")
  headers.delete("connection")
  headers.delete("content-length")
  headers.delete("authorization")
  deleteCloudflareAccessHeaders(headers)

  applyCloudflareAccessHeaders(headers)

  const response = await fetch(backendUrl, {
    method: request.method,
    headers,
    body:
      request.method === "GET" || request.method === "HEAD"
        ? undefined
        : await request.arrayBuffer(),
    cache: "no-store",
  })
  const responseHeaders = new Headers(response.headers)

  responseHeaders.delete("content-encoding")
  responseHeaders.delete("content-length")

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  })
}

export const GET = proxy
export const POST = proxy
export const PUT = proxy
export const PATCH = proxy
export const DELETE = proxy
export const HEAD = proxy
export const OPTIONS = proxy
