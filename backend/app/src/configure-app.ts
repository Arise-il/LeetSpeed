import cookieParser from 'cookie-parser';
import { HttpStatus, ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppException } from './common/app.exception.js';
import { CatchEverythingFilter } from './common/filters/global-exception.filter.js';
import express from 'express'
import { resolve } from 'node:path';

export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('api', {
    exclude: [
      'health',
    ],
  });
  const uploadDir = app.get(ConfigService).getOrThrow('UPLOAD_DIR');
  app.use('/uploads', express.static(resolve(uploadDir)))
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => {
        const message = errors
          .flatMap((error) => Object.values(error.constraints ?? {}))
          .join(', ');

        return new AppException(
          HttpStatus.BAD_REQUEST,
          'VALIDATION_ERROR',
          message,
        );
      },
    }),
  );
  app.useGlobalFilters(new CatchEverythingFilter());
  app.enableCors({
    origin: app.get(ConfigService).getOrThrow<string>('CORS_ORIGIN'),
    credentials: true,
  });
  const config = new DocumentBuilder()
    .setTitle('API transcendence')
    .setDescription('API documentation')
    .setVersion('1.0')
    .addCookieAuth(
      'refresh_token',
      { type: 'apiKey', in: 'cookie' },
      'refresh_token',
    )
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);

  // Apply Bearer authentication globally
  document.security = [{ bearer: [] }];

  SwaggerModule.setup('docs', app, document, { useGlobalPrefix: false });
}
