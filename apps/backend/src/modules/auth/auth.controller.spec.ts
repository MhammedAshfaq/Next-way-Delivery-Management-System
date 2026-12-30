import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { AuthRepository } from '../../db/auth/auth.repository';
import { AUTH_RATE_LIMITS } from './auth.constants';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UpdateCurrentUserDto } from './dto/request/update-current-user.dto';

describe('AuthController', () => {
  const authService = {
    login: jest.fn().mockResolvedValue({}),
    logout: jest.fn().mockResolvedValue(undefined),
    getCurrentUser: jest.fn().mockResolvedValue({ username: 'admin' }),
    updateCurrentUser: jest.fn().mockResolvedValue({ username: 'admin' }),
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

  it('returns the current user only to someone signed in', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
    expect(authService.getCurrentUser).not.toHaveBeenCalled();

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', 'Bearer token')
      .expect(200);
    expect(authService.getCurrentUser).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-id' }),
    );
  });

  it('lets a signed-in user change only their own theme', async () => {
    // The same options as app.module.ts.
    const validate = (body: object) =>
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }).transform(body, {
        type: 'body',
        metatype: UpdateCurrentUserDto,
      });
    await expect(validate({})).rejects.toThrow();
    await expect(validate({ theme: 'BLUE' })).rejects.toThrow();
    await expect(validate({ theme: 'DARK', status: 'ACTIVE' })).rejects.toThrow();

    await request(app.getHttpServer()).patch('/auth/me').send({ theme: 'DARK' }).expect(401);
    expect(authService.updateCurrentUser).not.toHaveBeenCalled();

    await request(app.getHttpServer())
      .patch('/auth/me')
      .set('Authorization', 'Bearer token')
      .send({ theme: 'DARK' })
      .expect(200);
    expect(authService.updateCurrentUser).toHaveBeenCalledWith(
      { theme: 'DARK' },
      expect.objectContaining({ userId: 'user-id' }),
    );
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
