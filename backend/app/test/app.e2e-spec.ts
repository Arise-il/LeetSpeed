import {
  Body,
  Controller,
  INestApplication,
  Post,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { IsString } from 'class-validator';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { CatchEverythingFilter } from '../src/common/filters/global-exception.filter.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

class ValidationDto {
  @IsString()
  name!: string;
}

@Controller('validation')
class ValidationController {
  @Post()
  create(@Body() body: ValidationDto): ValidationDto {
    return body;
  }
}

describe('App conventions (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ValidationController],
    })
      .overrideProvider(PrismaService)
      .useValue({
        $queryRaw: async () => [{ '?column?': 1 }],
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api', { exclude: ['health'] });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new CatchEverythingFilter());

    const swaggerConfig = new DocumentBuilder()
      .setTitle('API transcendence')
      .setDescription('API documentation')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup(
      'docs',
      app,
      SwaggerModule.createDocument(app, swaggerConfig),
      { useGlobalPrefix: false },
    );

    await app.init();
  });

  it('serves API routes under /api and health outside the prefix', async () => {
    await request(app.getHttpServer()).get('/api').expect(200, 'Hello World!');
    await request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok', database: 'connected' });
  });

  it('returns validation errors in the common envelope', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/validation')
      .send({ name: 'racer', unexpected: true })
      .expect(400);

    expect(response.body.error.code).toBe('BAD_REQUEST');
    expect(response.body.error.message).toContain('property unexpected');
  });

  it('serves Swagger documentation outside the API prefix', async () => {
    await request(app.getHttpServer()).get('/docs').expect(200);
  });

  afterAll(async () => {
    await app.close();
  });
});
