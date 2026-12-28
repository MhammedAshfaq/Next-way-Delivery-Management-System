import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpLoggingInterceptor } from './common/http-logging.interceptor';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const environment = app.get(ConfigService);
  // Only trust X-Forwarded-For from known proxies; clients could otherwise evade rate limits.
  app.set('trust proxy', Number(environment.get<string>('TRUST_PROXY_HOPS') || 0));
  app.setGlobalPrefix('api');
  app.useGlobalInterceptors(new HttpLoggingInterceptor());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  const swaggerEnabled = environment.get<string>('NODE_ENV') !== 'production';
  if (swaggerEnabled) {
    const config = new DocumentBuilder()
      .setTitle('NEXTWAY API')
      .setDescription('NEXTWAY delivery management API.')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
  }

  await app.listen(3003);
  if (swaggerEnabled) {
    new Logger('Bootstrap').log('Swagger UI: http://localhost:3003/api/docs');
  }
}

void bootstrap();
