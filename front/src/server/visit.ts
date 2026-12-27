import { sealData, unsealData } from "iron-session"
import type { NextRequest, NextResponse } from "next/server"

const cookie = "__Host-visit"
const ttl = 12 * 60 * 60

function options() {
  const password = process.env.VISIT_PASSWORD
  if (!password || password.length < 32) {
    throw new Error("VISIT_PASSWORD is missing or too short")
  }
  return { password, ttl }
}

export async function issueVisit(response: NextResponse) {
  const value = await sealData({ active: true }, options())
  response.cookies.set(cookie, value, {
    path: "/",
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: ttl,
  })
  response.headers.set("Cache-Control", "private, no-store")
}

export async function hasVisit(request: NextRequest) {
  const value = request.cookies.get(cookie)?.value
  if (!value) return false

  const visit = await unsealData<{ active?: boolean }>(value, options())
  return visit.active === true
}
