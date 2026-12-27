import { timingSafeEqual } from "node:crypto"
import type { CanActivate, ExecutionContext } from "@nestjs/common"
import type { Request } from "express"

export class ServiceGuard implements CanActivate {
  private readonly expected: Buffer

  constructor(token: string | undefined) {
    if (!token || token.length < 32) {
      throw new Error("BACKEND_SERVICE_TOKEN is missing or too short")
    }
    this.expected = Buffer.from(`Bearer ${token}`)
  }

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>()
    if (
      request.method === "GET" &&
      request.path === "/health" &&
      request.socket.remoteAddress === "127.0.0.1"
    ) {
      return true
    }

    const actual = Buffer.from(request.headers.authorization ?? "")
    return (
      actual.length === this.expected.length &&
      timingSafeEqual(actual, this.expected)
    )
  }
}
