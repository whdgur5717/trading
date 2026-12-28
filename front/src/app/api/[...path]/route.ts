import { backendHeaders } from "@/server/backend-headers"
import type { NextRequest } from "next/server"

import { hasVisit } from "@/server/visit"

const browserRoutes = new Set(["stocks/suggestion", "realtime/stream"])

type RouteContext = {
  params: Promise<{
    path: string[]
  }>
}

async function proxy(request: NextRequest, context: RouteContext) {
  const { path } = await context.params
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

export const GET = proxy
export const POST = proxy
export const PUT = proxy
export const PATCH = proxy
export const DELETE = proxy
export const HEAD = proxy
export const OPTIONS = proxy
