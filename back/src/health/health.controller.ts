import { Controller, Get, Header } from "@nestjs/common"
import { HealthCheckDto } from "./health.dto"

@Controller("health")
export class HealthController {
  @Get()
  @Header("X-Release-Id", process.env.RELEASE_ID ?? "local")
  check(): HealthCheckDto {
    return {
      status: "ok" as const,
    }
  }
}
