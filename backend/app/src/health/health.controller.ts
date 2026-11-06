import { Controller, Get } from '@nestjs/common';
import { HealthService } from './health.service.js';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';


@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) { }

  @Get()
  @ApiOperation({ summary: 'Check application and database health' })
  @ApiOkResponse({ description: 'Application and database are healthy.' })
  @ApiServiceUnavailableResponse({ description: 'Database is unavailable.' })
  check() {
    return this.healthService.check();
  }
}

