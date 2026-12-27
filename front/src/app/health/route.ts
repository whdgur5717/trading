import { backendHeaders } from "@/server/backend-headers"

export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" }
  if (
    process.env.TRADING_ECS !== "1" ||
    !request.headers.has("X-Release-Probe")
  ) {
    return new Response("OK", { headers })
  }

  const response = await fetch(new URL("/health", process.env.API_BASE_URL), {
    headers: backendHeaders(
      request.headers,
      process.env.BACKEND_SERVICE_TOKEN!
    ),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(3000),
  })
  if (!response.ok) return new Response(null, { status: 503, headers })

  return Response.json(
    {
      front: process.env.RELEASE_ID,
      back: response.headers.get("X-Release-Id"),
      slot: new URL(process.env.API_BASE_URL!).hostname,
    },
    { headers }
  )
}
