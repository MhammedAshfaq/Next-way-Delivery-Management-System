import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AuthRepository } from '../../db/auth/auth.repository';
import { MailerService } from '../../mailer/mailer.service';
import { AuditService } from '../audit/audit.service';
import { RbacService } from '../rbac/rbac.service';
import { AuthService } from './auth.service';
import { PasswordHasher } from './password-hasher.service';
import { SecurityCryptoService } from './security-crypto.service';

describe('AuthService', () => {
  const repository = {
    findLoginUser: jest.fn(),
    findCurrentUser: jest.fn(),
    updateCurrentUser: jest.fn(),
    findEligiblePasswordResetUser: jest.fn(),
    findUserByValidResetToken: jest.fn(),
    completePasswordReset: jest.fn(),
    savePasswordResetToken: jest.fn(),
    issueTokens: jest.fn(),
    recordFailedLogin: jest.fn(),
  };
  const jwt = { signAsync: jest.fn() };
  const crypto = { randomToken: jest.fn(), hash: jest.fn() };
  const audit = { record: jest.fn() };
  const mailer = { isConfigured: jest.fn(), sendPasswordReset: jest.fn() };
  const passwordHasher = { verify: jest.fn(), verifyUnknownUser: jest.fn(), hash: jest.fn() };
  const rbac = { getPermissions: jest.fn() };
  const credentials = { username: 'admin', password: 'a-password' };
  const activeUser = {
    id: 'user-id',
    passwordHash: 'stored-hash',
    status: 'ACTIVE',
    deletedAt: null,
    lockedUntil: null,
  };
  let auth: AuthService;

  beforeEach(async () => {
    jest.resetAllMocks();
    repository.findLoginUser.mockResolvedValue(activeUser);
    repository.issueTokens.mockResolvedValue(true);
    jwt.signAsync.mockResolvedValue('access-token');
    crypto.randomToken.mockReturnValue('refresh-token');
    crypto.hash.mockReturnValue('refresh-token-hash');
    passwordHasher.verify.mockResolvedValue(true);
    rbac.getPermissions.mockResolvedValue(['users:read']);

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: AuthRepository, useValue: repository },
        { provide: JwtService, useValue: jwt },
        { provide: SecurityCryptoService, useValue: crypto },
        { provide: AuditService, useValue: audit },
        { provide: MailerService, useValue: mailer },
        { provide: PasswordHasher, useValue: passwordHasher },
        { provide: RbacService, useValue: rbac },
      ],
    }).compile();
    auth = moduleRef.get(AuthService);
  });

  it('issues access and refresh tokens after valid username and password', async () => {
    await expect(
      auth.login(
        { username: ' ADMIN ', password: 'correct-password', deviceName: 'browser' },
        { ipAddress: '10.0.0.1', userAgent: 'agent' },
      ),
    ).resolves.toEqual({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      tokenType: 'Bearer',
      expiresIn: expect.any(Number),
    });

    expect(repository.findLoginUser).toHaveBeenCalledWith('admin');
    expect(passwordHasher.verify).toHaveBeenCalledWith('stored-hash', 'correct-password');
    expect(repository.issueTokens).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-id',
        passwordHash: 'stored-hash',
        tokenHash: 'refresh-token-hash',
        session: { ipAddress: '10.0.0.1', userAgent: 'agent', deviceName: 'browser' },
        eventType: 'auth.login.succeeded',
      }),
    );
  });

  it('updates the theme of the current user', async () => {
    const user = { username: 'admin', firstName: 'Ops', lastName: 'Admin', theme: 'DARK' };
    repository.updateCurrentUser.mockResolvedValue(user);
    await expect(
      auth.updateCurrentUser({ theme: 'DARK' }, { userId: 'user-id' }),
    ).resolves.toEqual({ ...user, permissions: ['users:read'] });
    expect(repository.updateCurrentUser).toHaveBeenCalledWith('user-id', { theme: 'DARK' });

    repository.updateCurrentUser.mockResolvedValue(null);
    await expect(
      auth.updateCurrentUser({ theme: 'DARK' }, { userId: 'user-id' }),
    ).rejects.toThrow('User not found');
  });

  it('returns only the names, theme, and permissions of the current user', async () => {
    const user = { username: 'admin', firstName: 'Ops', lastName: 'Admin', theme: 'LIGHT' };
    repository.findCurrentUser.mockResolvedValue({ ...user, passwordHash: 'stored-hash' });
    await expect(auth.getCurrentUser({ userId: 'user-id' })).resolves.toEqual({
      ...user,
      permissions: ['users:read'],
    });
    expect(repository.findCurrentUser).toHaveBeenCalledWith('user-id');

    repository.findCurrentUser.mockResolvedValue(null);
    await expect(auth.getCurrentUser({ userId: 'user-id' })).rejects.toThrow('User not found');
  });

  it('does not issue tokens when the password is invalid', async () => {
    passwordHasher.verify.mockResolvedValue(false);

    await expect(auth.login(credentials, {})).rejects.toBeInstanceOf(UnauthorizedException);

    expect(repository.issueTokens).not.toHaveBeenCalled();
    expect(repository.recordFailedLogin).toHaveBeenCalledWith(
      'user-id',
      expect.any(Number),
      expect.any(Number),
    );
  });

  it('spends the same effort on an unknown username', async () => {
    repository.findLoginUser.mockResolvedValue(null);

    await expect(auth.login(credentials, {})).rejects.toThrow(
      'Invalid username, email or password',
    );
    expect(passwordHasher.verifyUnknownUser).toHaveBeenCalledWith('a-password');
  });

  it.each([true, false])(
    'reports a locked account the same way when password validity is %s',
    async (passwordIsValid) => {
      passwordHasher.verify.mockResolvedValue(passwordIsValid);
      repository.findLoginUser.mockResolvedValue({
        ...activeUser,
        lockedUntil: new Date(Date.now() + 9.5 * 60_000),
      });

      await expect(auth.login(credentials, {})).rejects.toMatchObject({
        status: 423,
        message: expect.stringContaining('Try again in 10 minutes'),
      });
      expect(repository.issueTokens).not.toHaveBeenCalled();
      expect(repository.recordFailedLogin).not.toHaveBeenCalled();
      expect(audit.record).toHaveBeenCalledWith('auth.login.failed', expect.anything());
    },
  );

  it('rejects a blocked account even with the correct password', async () => {
    repository.findLoginUser.mockResolvedValue({ ...activeUser, status: 'BLOCKED' });

    await expect(auth.login(credentials, {})).rejects.toThrow(
      'Invalid username, email or password',
    );
    expect(repository.issueTokens).not.toHaveBeenCalled();
    expect(repository.recordFailedLogin).not.toHaveBeenCalled();
  });

  it('rejects login when the account changed during verification', async () => {
    repository.issueTokens.mockResolvedValue(false);

    await expect(auth.login(credentials, {})).rejects.toThrow(
      'Invalid username, email or password',
    );
    expect(audit.record).toHaveBeenCalledWith('auth.login.failed', expect.anything());
  });

  it('answers forgot-password without waiting for mail delivery', async () => {
    mailer.isConfigured.mockReturnValue(true);
    mailer.sendPasswordReset.mockReturnValue(new Promise(() => undefined));
    repository.findEligiblePasswordResetUser.mockResolvedValue({ id: 'user-id', email: 'a@b.co' });
    repository.savePasswordResetToken.mockResolvedValue(true);

    await expect(auth.forgotPassword({ email: 'a@b.co' }, {})).resolves.toBeUndefined();
    await new Promise(setImmediate);
    expect(mailer.sendPasswordReset).toHaveBeenCalledTimes(1);
  });

  it('sends no email during the reset cooldown', async () => {
    mailer.isConfigured.mockReturnValue(true);
    repository.findEligiblePasswordResetUser.mockResolvedValue({ id: 'user-id', email: 'a@b.co' });
    repository.savePasswordResetToken.mockResolvedValue(false);

    await auth.forgotPassword({ email: 'a@b.co' }, {});
    await new Promise(setImmediate);
    expect(mailer.sendPasswordReset).not.toHaveBeenCalled();
  });

  it('rejects an unknown or already used reset token', async () => {
    const dto = { token: 'reset-token', newPassword: 'new-password-123' };
    repository.findUserByValidResetToken.mockResolvedValue(null);
    await expect(auth.resetPassword(dto, {})).rejects.toBeInstanceOf(UnauthorizedException);
    expect(repository.completePasswordReset).not.toHaveBeenCalled();

    repository.findUserByValidResetToken.mockResolvedValue({ id: 'user-id' });
    repository.completePasswordReset.mockResolvedValue(false);
    await expect(auth.resetPassword(dto, {})).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
