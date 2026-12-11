import { Logger, ValidationError, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import fastifyCookie from '@fastify/cookie';
import fastifyHelmet from '@fastify/helmet';
import { AppModule } from './app.module';
import { BusinessException } from './common/exceptions/business.exception';

const API_PREFIX = 'api/v1';

function flattenValidationErrors(errors: ValidationError[]) {
  return errors.map((e) => ({
    field: e.property,
    messages: Object.values(e.constraints ?? {}),
  }));
}

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ trustProxy: true }),
  );
  const config = app.get(ConfigService);
  const isProd = config.get<string>('NODE_ENV') === 'production';

  app.setGlobalPrefix(API_PREFIX);

  // Keamanan dasar. CSP dilonggarkan hanya di luar production agar Swagger UI tampil.
  await app.register(fastifyHelmet, { contentSecurityPolicy: isProd ? undefined : false });
  await app.register(fastifyCookie);
  app.enableCors({
    origin: config.getOrThrow<string>('CORS_ORIGIN').split(','),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // buang field yang tidak ada di DTO
      forbidNonWhitelisted: true, // tolak request yang membawa field asing
      transform: true,
      exceptionFactory: (errors) =>
        new BusinessException(
          'VALIDATION_ERROR',
          'Validation failed',
          400,
          flattenValidationErrors(errors),
        ),
    }),
  );

  if (!isProd) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Naatora API')
      .setDescription('Plan • Organize • Achieve')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swaggerConfig));
  }

  app.enableShutdownHooks();

  const port = config.getOrThrow<number>('PORT');
  await app.listen(port, '0.0.0.0');
  const logger = new Logger('Bootstrap');
  logger.log(`API:     http://localhost:${port}/${API_PREFIX}`);
  if (!isProd) logger.log(`Swagger: http://localhost:${port}/docs`);
}

void bootstrap();
