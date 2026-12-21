import cookieParser from 'cookie-parser';
import { HttpStatus, ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppException } from './common/app.exception.js';
import { CatchEverythingFilter } from './common/filters/global-exception.filter.js';
import express from 'express';
import { resolve } from 'node:path';

export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('api', {
    exclude: ['health'],
  });
  const settings = app.get(ConfigService);
  const origin = settings.getOrThrow<string>('CORS_ORIGIN');
  // Only the private Compose API sits behind one header-rewriting Nginx hop.
  if (settings.get<boolean>('TRUST_NGINX')) {
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
  }
  const uploadDir = settings.getOrThrow('UPLOAD_DIR');
  app.use('/uploads', express.static(resolve(uploadDir)));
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
    origin,
    credentials: true,
  });
  app.use(
    '/api/auth',
    (
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      // Top-level OAuth navigation uses its own state check. Preserve non-browser clients.
      const supplied = req.headers.origin;
      const site = req.headers['sec-fetch-site'];
      if (
        req.method === 'POST' &&
        (supplied !== undefined
          ? supplied !== origin
          : site !== undefined && site !== 'same-origin')
      ) {
        res
          .status(403)
          .json({ error: { code: 'FORBIDDEN', message: 'Untrusted origin' } });
        return;
      }
      next();
    },
  );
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
