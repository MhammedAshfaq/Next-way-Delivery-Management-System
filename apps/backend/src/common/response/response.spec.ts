import {
  Body,
  ConflictException,
  Controller,
  Get,
  HttpStatus,
  INestApplication,
  Logger,
  Post,
  ValidationPipe,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { IsString } from 'class-validator';
import request from 'supertest';
import { ApiResult } from './api-result.decorator';
import { GlobalExceptionFilter } from './global-exception.filter';
import { ResponseInterceptor } from './response.interceptor';

class CreateDto {
  @IsString()
  name!: string;
}

@Controller()
class ExampleController {
  @Post('items')
  @ApiResult({ summary: 'Create', status: HttpStatus.CREATED, message: 'Item created' })
  create(@Body() body: CreateDto): CreateDto {
    return body;
  }

  @Post('actions')
  @ApiResult({ summary: 'Act', message: 'Action done' })
  act(): void {}

  @Get('conflict')
  conflict(): void {
    throw new ConflictException('Already exists');
  }

  @Get('crash')
  crash(): void {
    throw new Error('secret database detail');
  }
}

describe('API response format', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ExampleController],
      providers: [
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_FILTER, useClass: GlobalExceptionFilter },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const failure = (status: number, code: string, message: unknown, details: unknown = []) => ({
    success: false,
    status,
    message,
    data: null,
    error: { code, details },
  });

  it('wraps created data with status 201', async () => {
    const response = await request(app.getHttpServer()).post('/items').send({ name: 'a' });
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      success: true,
      status: 201,
      message: 'Item created',
      data: { name: 'a' },
      error: null,
    });
  });

  it('returns null data with status 200 when a POST has no result', async () => {
    const response = await request(app.getHttpServer()).post('/actions');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      status: 200,
      message: 'Action done',
      data: null,
      error: null,
    });
  });

  it('lists validation problems', async () => {
    const response = await request(app.getHttpServer()).post('/items').send({});
    expect(response.status).toBe(400);
    expect(response.body).toEqual(
      failure(400, 'BAD_REQUEST', 'Validation failed', ['name must be a string']),
    );
  });

  it('formats HTTP exceptions and unknown routes', async () => {
    const conflict = await request(app.getHttpServer()).get('/conflict');
    expect(conflict.status).toBe(409);
    expect(conflict.body).toEqual(failure(409, 'CONFLICT', 'Already exists'));

    const missing = await request(app.getHttpServer()).get('/missing');
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual(failure(404, 'NOT_FOUND', expect.any(String)));
  });

  it('formats malformed and oversized request bodies', async () => {
    const malformed = await request(app.getHttpServer())
      .post('/items')
      .set('Content-Type', 'application/json')
      .send('{bad');
    expect(malformed.status).toBe(400);
    expect(malformed.body).toEqual(failure(400, 'BAD_REQUEST', expect.any(String)));

    const oversized = await request(app.getHttpServer())
      .post('/items')
      .send({ name: 'a'.repeat(200_000) });
    expect(oversized.status).toBe(413);
    expect(oversized.body).toEqual(failure(413, 'PAYLOAD_TOO_LARGE', expect.any(String)));
  });

  it('logs unexpected errors without exposing them', async () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const response = await request(app.getHttpServer()).get('/crash');
    expect(response.status).toBe(500);
    expect(response.body).toEqual(
      failure(500, 'INTERNAL_SERVER_ERROR', 'Internal server error'),
    );
    expect(log).toHaveBeenCalledWith(
      'Unhandled exception',
      expect.stringContaining('secret database detail'),
    );
    log.mockRestore();
  });
});
