import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AuthRepository } from '../db/auth/auth.repository';
import { AccessTokenGuard } from './auth.guards';
import { AuthenticatedRequest } from './auth.types';

describe('AccessTokenGuard', () => {
  it('accepts an access token for an active user', async () => {
    const request = {
      headers: { authorization: 'Bearer access-token' },
    } as AuthenticatedRequest;
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    const jwt = {
      verifyAsync: jest.fn().mockResolvedValue({
        sub: 'user-id',
        sid: 'family-id',
        purpose: 'access',
      }),
    };
    const repository = {
      findActiveSessionUser: jest.fn().mockResolvedValue({ id: 'user-id' }),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        AccessTokenGuard,
        { provide: JwtService, useValue: jwt },
        { provide: AuthRepository, useValue: repository },
      ],
    }).compile();

    await expect(
      moduleRef.get(AccessTokenGuard).canActivate(context),
    ).resolves.toBe(true);
    expect(repository.findActiveSessionUser).toHaveBeenCalledWith('user-id', 'family-id');
    expect(request.user).toEqual({ userId: 'user-id' });
  });

  it('rejects an access token for a revoked session or inactive user', async () => {
    const request = {
      headers: { authorization: 'Bearer access-token' },
    } as AuthenticatedRequest;
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    const jwt = {
      verifyAsync: jest.fn().mockResolvedValue({
        sub: 'user-id',
        sid: 'family-id',
        purpose: 'access',
      }),
    };
    const repository = {
      findActiveSessionUser: jest.fn().mockResolvedValue(null),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        AccessTokenGuard,
        { provide: JwtService, useValue: jwt },
        { provide: AuthRepository, useValue: repository },
      ],
    }).compile();

    await expect(
      moduleRef.get(AccessTokenGuard).canActivate(context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an access token that is not bound to a session', async () => {
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: { authorization: 'Bearer legacy-token' } }),
      }),
    } as unknown as ExecutionContext;
    const jwt = { verifyAsync: jest.fn().mockResolvedValue({ sub: 'user-id', purpose: 'access' }) };
    const repository = { findActiveSessionUser: jest.fn() };
    const guard = new AccessTokenGuard(
      jwt as unknown as JwtService,
      repository as unknown as AuthRepository,
    );

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(repository.findActiveSessionUser).not.toHaveBeenCalled();
  });
});
