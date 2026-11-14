import cookieParser from 'cookie-parser';
import { HttpStatus, RequestMethod, ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppException } from './common/app.exception.js';
import { CatchEverythingFilter } from './common/filters/global-exception.filter.js';

export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('api', {
    exclude: [
      'health',
      { path: 'auth/signup', method: RequestMethod.POST },
      { path: 'auth/signin', method: RequestMethod.POST },
      { path: 'auth/refresh', method: RequestMethod.POST },
      { path: 'auth/logout', method: RequestMethod.POST },
    ],
  });
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: () =>
        new AppException(
          HttpStatus.BAD_REQUEST,
          'VALIDATION_ERROR',
          'Request body or query is invalid.',
        ),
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
      'access_token',
      { type: 'apiKey', in: 'cookie' },
      'access_token',
    )
    .addCookieAuth(
      'refresh_token',
      { type: 'apiKey', in: 'cookie' },
      'refresh_token',
    )
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config), {
    useGlobalPrefix: false,
  });
}
