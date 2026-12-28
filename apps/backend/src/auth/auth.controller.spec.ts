import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthRepository } from '../db/auth/auth.repository';
import { AUTH_RATE_LIMITS } from './auth.constants';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 30 }])],
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: { login: jest.fn().mockResolvedValue({}) } },
        { provide: JwtService, useValue: {} },
        { provide: AuthRepository, useValue: {} },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rate limits login and prevents caching of tokens', async () => {
    const login = () =>
      request(app.getHttpServer()).post('/auth/login').send({ username: 'a', password: 'b' });
    for (let attempt = 0; attempt < AUTH_RATE_LIMITS.login.default.limit; attempt += 1) {
      await login().expect(200).expect('Cache-Control', 'no-store');
    }
    await login().expect(429);
  });
});
