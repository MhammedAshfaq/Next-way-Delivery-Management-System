import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthRepository } from '../../../db/auth/auth.repository';
import { AuthenticatedRequest } from '../../../types/auth/auth.types';
import { AccessTokenGuard } from './access-token.guard';

describe('AccessTokenGuard', () => {
  const verifyAsync = jest.fn();
  const findActiveSessionUser = jest.fn();
  const guard = new AccessTokenGuard(
    { verifyAsync } as unknown as JwtService,
    { findActiveSessionUser } as unknown as AuthRepository,
  );
  let request: AuthenticatedRequest;
  let context: ExecutionContext;

  beforeEach(() => {
    verifyAsync
      .mockReset()
      .mockResolvedValue({ sub: 'user-id', sid: 'family-id', purpose: 'access' });
    findActiveSessionUser.mockReset().mockResolvedValue({ id: 'user-id' });
    request = { headers: { authorization: 'Bearer access-token' } } as AuthenticatedRequest;
    context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  });

  it('accepts an access token for an active user', async () => {
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(findActiveSessionUser).toHaveBeenCalledWith('user-id', 'family-id');
    expect(request.user).toEqual({ userId: 'user-id' });
  });

  it('rejects an access token for a revoked session or inactive user', async () => {
    findActiveSessionUser.mockResolvedValue(null);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an access token that is not bound to a session', async () => {
    verifyAsync.mockResolvedValue({ sub: 'user-id', purpose: 'access' });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(findActiveSessionUser).not.toHaveBeenCalled();
  });

  it('rejects a missing or unverifiable token', async () => {
    verifyAsync.mockRejectedValue(new Error('jwt expired'));
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);

    request.headers = {};
    await expect(guard.canActivate(context)).rejects.toThrow('A bearer token is required');
  });
});
