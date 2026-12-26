import { Module } from "@nestjs/common"
import { ExternalModule } from "../external/external.module"
import { DisclosuresController } from "./disclosures.controller"
import { DisclosuresService } from "./disclosures.service"

@Module({
  imports: [ExternalModule],
  controllers: [DisclosuresController],
  providers: [DisclosuresService],
})
export class DisclosuresModule {}
