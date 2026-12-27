import { resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { ConsoleLogger } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { NestFactory } from "@nestjs/core"
import { NestExpressApplication } from "@nestjs/platform-express"
import { SwaggerModule, type OpenAPIObject } from "@nestjs/swagger"
import { AppModule } from "./app.module"
import { configureApp } from "./bootstrap/app-bootstrap"
import { ServiceGuard } from "./bootstrap/service.guard"

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: new ConsoleLogger({
      json: process.env.NODE_ENV === "production",
    }),
  })
  const config = app.get(ConfigService)

  configureApp(app)
  if (
    process.env.TRADING_ECS === "1" ||
    process.env.AWS_EXECUTION_ENV === "AWS_ECS_EC2"
  ) {
    app.useGlobalGuards(new ServiceGuard(process.env.BACKEND_SERVICE_TOKEN))
  }

  if (process.env.NODE_ENV !== "production") {
    const { createOpenApiDocument } = (await import(
      pathToFileURL(
        resolve(process.cwd(), "openapi/create-openapi-document.mjs")
      ).href
    )) as {
      createOpenApiDocument: (app: NestExpressApplication) => OpenAPIObject
    }

    SwaggerModule.setup("docs", app, createOpenApiDocument(app))
  }

  const port = config.getOrThrow<number>("PORT")
  const host = config.getOrThrow<string>("HOST")

  await app.listen(port, host)
}

bootstrap()
