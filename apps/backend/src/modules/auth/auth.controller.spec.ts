import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { AuthRepository } from '../../db/auth/auth.repository';
import { AUTH_RATE_LIMITS } from './auth.constants';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  const authService = {
    login: jest.fn().mockResolvedValue({}),
    logout: jest.fn().mockResolvedValue(undefined),
  };
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 30 }])],
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authService },
        {
          provide: JwtService,
          useValue: {
            verifyAsync: jest
              .fn()
              .mockResolvedValue({ sub: 'user-id', sid: 'family-id', purpose: 'access' }),
          },
        },
        {
          provide: AuthRepository,
          useValue: { findActiveSessionUser: jest.fn().mockResolvedValue({ id: 'user-id' }) },
        },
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

  it('passes the signed-in user and client details to the service', async () => {
    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Authorization', 'Bearer token')
      .set('User-Agent', 'test-agent')
      .send({ refreshToken: 'refresh-token' })
      .expect(200);

    expect(authService.logout).toHaveBeenCalledWith(
      { refreshToken: 'refresh-token' },
      { userId: 'user-id', ipAddress: expect.any(String), userAgent: 'test-agent' },
    );
  });
});
