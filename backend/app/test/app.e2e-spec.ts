import { Body, Controller, INestApplication, Post } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { IsString } from 'class-validator';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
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
    // Startup checks for interrupted matches inside a Prisma transaction.
    const tx = { match: { findMany: async () => [] } };
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ValidationController],
    })
      .overrideProvider(PrismaService)
      .useValue({
        $transaction: (run: (client: typeof tx) => Promise<number>) => run(tx),
        $queryRaw: async () => [{ '?column?': 1 }],
      })
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);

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

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toContain('property unexpected should not exist');
  });

  it('serves Swagger and preserves health documentation', async () => {
    await request(app.getHttpServer()).get('/docs').expect(200);
    const response = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    expect(response.body.paths['/health'].get.summary).toBe(
      'Check application and database health',
    );
  });

  afterAll(async () => {
    await app.close();
  });
});
