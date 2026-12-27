import { NextResponse, type NextRequest } from "next/server"
import { issueVisit } from "@/server/visit"

export async function proxy(request: NextRequest) {
  const response = NextResponse.next()
  if (process.env.TRADING_ECS === "1" && request.method === "GET") {
    await issueVisit(response)
  }
  return response
}

export const config = { matcher: ["/", "/result"] }
