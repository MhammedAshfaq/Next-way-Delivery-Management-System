import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { SUCCESS_MESSAGES } from "../../common/constants/messages.constants";
import { ApiResult } from "../../common/response/api-result.decorator";
import { HealthResponseDto } from "./dto/response/health-response.dto";

@ApiTags("health")
@Controller("health")
export class HealthController {
  @Get()
  @ApiResult({
    summary: "Check that the API is running",
    description: "Does not check the database or other services.",
    message: SUCCESS_MESSAGES.HEALTH.OK,
    type: HealthResponseDto,
  })
  check(): HealthResponseDto {
    return { status: "ok" };
  }
}
