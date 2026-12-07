import { rateLimit } from 'express-rate-limit';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';

import { AppModule } from './app.module';
import { RedisIoAdapter } from './redis/redis-io.adapter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const config = app.get(ConfigService);

  app.use(helmet());
  app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      statusCode: 429,
      message: 'Too many requests. Try again later.',
    },
  }),
);

app.use(
  '/api/auth/login',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      statusCode: 429,
      message: 'Too many login attempts.',
    },
  }),
);

  app.enableCors({
    origin:
      config.get<string>('FRONTEND_URL') ||
      'http://localhost:3000',

    methods: [
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
      'OPTIONS',
    ],

    allowedHeaders: [
      'Content-Type',
      'Authorization',
    ],

    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  const redisAdapter = new RedisIoAdapter(app);

  await redisAdapter.connectToRedis(
    config.get<string>('REDIS_URL') ||
      'redis://localhost:6379',
  );

  app.useWebSocketAdapter(redisAdapter);

  const port = Number(
    config.get('PORT') || 4000,
  );

  await app.listen(port);

  console.log(
    `ConnectHub API running on http://localhost:${port}/api`,
  );
}

bootstrap();