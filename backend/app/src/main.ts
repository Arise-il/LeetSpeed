import 'dotenv/config'
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';


async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  // This for alowing the frontend because of the CORS 
  // app.enableCors({
  //   origin: 'http://localhost:5173', // Your frontend URL
  // });

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
