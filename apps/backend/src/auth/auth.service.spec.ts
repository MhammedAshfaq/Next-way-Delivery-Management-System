import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { AuthRepository } from '../db/auth/auth.repository';
import { MailerService } from '../mailer/mailer.service';
import { AuthService } from './auth.service';
import { PasswordHasher } from './password-hasher.service';
import { SecurityCryptoService } from './security-crypto.service';

describe('AuthService', () => {
  const repository = {
    findLoginUser: jest.fn(),
    findEligiblePasswordResetUser: jest.fn(),
    savePasswordResetToken: jest.fn(),
    issueTokens: jest.fn(),
    recordFailedLogin: jest.fn(),
  };
  const jwt = { signAsync: jest.fn() };
  const crypto = {
    randomToken: jest.fn(),
    hash: jest.fn(),
  };
  const audit = { record: jest.fn() };
  const mailer = {
    isConfigured: jest.fn(),
    sendPasswordReset: jest.fn(),
  };
  const passwordHasher = {
    verify: jest.fn(),
    verifyUnknownUser: jest.fn(),
    hash: jest.fn(),
  };
  let auth: AuthService;

  beforeEach(async () => {
    jest.clearAllMocks();
    repository.findLoginUser.mockResolvedValue({
      id: 'user-id',
      passwordHash: 'stored-hash',
      status: 'ACTIVE',
      deletedAt: null,
      lockedUntil: null,
    });
    repository.issueTokens.mockResolvedValue(true);
    jwt.signAsync.mockResolvedValue('access-token');
    crypto.randomToken.mockReturnValue('refresh-token');
    crypto.hash.mockReturnValue('refresh-token-hash');
    passwordHasher.verify.mockResolvedValue(true);

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: AuthRepository, useValue: repository },
        { provide: JwtService, useValue: jwt },
        { provide: SecurityCryptoService, useValue: crypto },
        { provide: AuditService, useValue: audit },
        { provide: MailerService, useValue: mailer },
        { provide: PasswordHasher, useValue: passwordHasher },
      ],
    }).compile();
    auth = moduleRef.get(AuthService);
  });

  it('issues access and refresh tokens after valid username and password', async () => {
    await expect(
      auth.login(' ADMIN ', 'correct-password', { deviceName: 'browser' }),
    ).resolves.toEqual({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      tokenType: 'Bearer',
      expiresIn: expect.any(Number),
    });

    expect(repository.findLoginUser).toHaveBeenCalledWith('admin');
    expect(passwordHasher.verify).toHaveBeenCalledWith(
      'stored-hash',
      'correct-password',
    );
    expect(repository.issueTokens).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-id',
        passwordHash: 'stored-hash',
        tokenHash: 'refresh-token-hash',
        eventType: 'auth.login.succeeded',
      }),
    );
  });

  it('does not issue tokens when the password is invalid', async () => {
    passwordHasher.verify.mockResolvedValue(false);

    await expect(
      auth.login('admin', 'wrong-password', {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(repository.issueTokens).not.toHaveBeenCalled();
    expect(repository.recordFailedLogin).toHaveBeenCalledWith(
      'user-id',
      expect.any(Number),
      expect.any(Number),
    );
  });

  it('rejects login when the account changed during verification', async () => {
    repository.issueTokens.mockResolvedValue(false);
    await expect(auth.login('admin', 'correct-password', {})).rejects.toThrow(
      'Invalid username or password',
    );
    expect(audit.record).toHaveBeenCalledWith('auth.login.failed', expect.anything());
  });

  it('answers forgot-password without waiting for mail delivery', async () => {
    mailer.isConfigured.mockReturnValue(true);
    mailer.sendPasswordReset.mockReturnValue(new Promise(() => undefined));
    repository.findEligiblePasswordResetUser.mockResolvedValue({ id: 'user-id', email: 'a@b.co' });
    repository.savePasswordResetToken.mockResolvedValue(true);

    await expect(auth.forgotPassword('a@b.co', {})).resolves.toEqual({
      message: expect.any(String),
    });
    await new Promise(setImmediate);
    expect(mailer.sendPasswordReset).toHaveBeenCalledTimes(1);
  });

  it('sends no email during the reset cooldown', async () => {
    mailer.isConfigured.mockReturnValue(true);
    repository.findEligiblePasswordResetUser.mockResolvedValue({ id: 'user-id', email: 'a@b.co' });
    repository.savePasswordResetToken.mockResolvedValue(false);

    await auth.forgotPassword('a@b.co', {});
    await new Promise(setImmediate);
    expect(mailer.sendPasswordReset).not.toHaveBeenCalled();
  });
});
