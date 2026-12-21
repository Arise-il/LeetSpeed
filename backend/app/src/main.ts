import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';
import { configureApp } from './configure-app.js';
import { ConfiguredIoAdapter } from './socket/configured-io.adapter.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  const config = app.get(ConfigService);
  app.useWebSocketAdapter(
    new ConfiguredIoAdapter(app, config.getOrThrow<string>('CORS_ORIGIN')),
  );
  await app.listen(config.getOrThrow<number>('PORT'));
}
await bootstrap();
