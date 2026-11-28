import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard.js';
import { PracticeService } from './practice.service.js';

@ApiTags('practice')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
@UseGuards(AuthGuard)
@Controller('practice')
export class PracticeController {
  constructor(private readonly practiceService: PracticeService) {}

  @Get('passages')
  @ApiOperation({ summary: 'Get practice passages grouped by difficulty' })
  @ApiOkResponse({
    description: 'Nonempty English practice passages for all difficulties.',
    schema: {
      example: {
        easy: ['the sun is warm and the sky is blue'],
        medium: ['steady practice improves confidence and accuracy'],
        hard: ['asynchronous communication requires synchronization'],
      },
    },
  })
  @ApiServiceUnavailableResponse({
    description: 'Practice passages are not configured for every difficulty.',
  })
  getPassages() {
    return this.practiceService.getPassages();
  }
}
