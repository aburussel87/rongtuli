import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { signPictures } from './artworks/picture-url';
import type { EnvironmentVariables } from './config/env.validation';
import { cacheControl } from './common/middleware/cache-control.middleware';
import { AppLogger } from './common/logging/app-logger';
import { requestLogging } from './common/logging/request-logging.middleware';
import { RealtimeAdapter } from './realtime/realtime.adapter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    // JSON lines in production (searchable on Render), readable text in development.
    logger: new AppLogger({ json: process.env.NODE_ENV === 'production' }),
  });
  const config = app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);
  const isProd = config.get('NODE_ENV', { infer: true }) === 'production';
  const cookieName = config.get('AUTH_COOKIE_NAME', { infer: true });
  const origins = config
    .get('CORS_ORIGINS', { infer: true })
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  // 1. Only trust X-Forwarded-* when we know exactly one proxy sits in front.
  if (config.get('TRUST_PROXY', { infer: true })) app.set('trust proxy', 1);

  // Request ID + access log, first so everything after it runs inside the request's context.
  app.use(requestLogging());

  // 2. Global prefix.
  app.setGlobalPrefix('api');

  // Avatars and banners come from Cloudflare R2's public URL, artwork pictures from the Worker (worker/).

  const picturesUrl = config.get('PICTURES_URL', { infer: true });
  if (picturesUrl) app.set('json replacer', signPictures(picturesUrl.replace(/\/+$/, ''), config.get('PICTURES_SIGNING_KEY', { infer: true })!));

  // 3. Security headers and cookies.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(cookieParser());

  // 4. CDNs may cache anonymous reads, never anything personal.
  app.use(cacheControl(cookieName));

  // 5. Body size limit (images go through multipart, which has its own limit).
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  // 6. CORS allow-list.
  app.enableCors({
    origin: origins,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Idempotency-Key', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 600,
  });

  // 7. Validation: strip and reject unknown properties, transform to DTO types.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );

  // 8. Graceful shutdown (closes Prisma and sockets on SIGTERM).
  app.enableShutdownHooks();

  app.useWebSocketAdapter(new RealtimeAdapter(app, origins));

  // 9. API docs outside production.
  if (!isProd) {
    const doc = new DocumentBuilder()
      .setTitle('Tulio API')
      .setDescription('Indie art marketplace: artworks, shop, commissions, moderation.')
      .setVersion('0.1.0')
      .addBearerAuth()
      .addCookieAuth(cookieName)
      .build();
    SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, doc));
  }

  const port = config.get('PORT', { infer: true });
  await app.listen(port);
  Logger.log(`API listening on http://localhost:${port}/api${isProd ? '' : ` (docs at /docs)`}`, 'Bootstrap');
}

void bootstrap();
