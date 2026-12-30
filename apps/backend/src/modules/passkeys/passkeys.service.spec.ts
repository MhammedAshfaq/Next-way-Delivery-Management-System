import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import * as webauthn from '@simplewebauthn/server';
import { PasskeysRepository } from '../../db/passkeys/passkeys.repository';
import { UniqueConstraintViolation } from '../../db/repository-errors';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { PasskeyLoginDto } from './dto/request/passkey-login.dto';
import { RegisterPasskeyDto } from './dto/request/register-passkey.dto';
import { PasskeysService } from './passkeys.service';

jest.mock('@simplewebauthn/server');

describe('PasskeysService', () => {
  const library = jest.mocked(webauthn);
  const repository = {
    saveChallenge: jest.fn(),
    consumeChallenge: jest.fn(),
    findRegistrationUser: jest.fn(),
    findForLogin: jest.fn(),
    recordUse: jest.fn(),
    create: jest.fn(),
    remove: jest.fn(),
  };
  const authService = { startSession: jest.fn(), assertCurrentPassword: jest.fn() };
  const audit = { record: jest.fn() };
  const actor = { userId: 'user-id', ipAddress: '10.0.0.1' };
  const loginDto = { response: { id: 'credential' } } as PasskeyLoginDto;
  const registerDto = { name: ' My iPhone ', response: {} } as RegisterPasskeyDto;
  const passkey = {
    id: 'passkey-id',
    userId: 'user-id',
    credentialId: 'credential',
    publicKey: new Uint8Array([1]),
    counter: 4n,
    user: { status: 'ACTIVE', lockedUntil: null as Date | null },
  };
  let passkeys: PasskeysService;

  beforeEach(async () => {
    jest.resetAllMocks();
    repository.findForLogin.mockResolvedValue(passkey);
    repository.consumeChallenge.mockResolvedValue(true);
    repository.recordUse.mockResolvedValue(true);
    authService.startSession.mockResolvedValue({ accessToken: 'access', refreshToken: 'refresh' });
    library.verifyAuthenticationResponse.mockImplementation(async ({ expectedChallenge }) => {
      await (expectedChallenge as (challenge: string) => boolean)('signed-challenge');
      return { verified: true, authenticationInfo: { newCounter: 5 } } as never;
    });
    library.verifyRegistrationResponse.mockImplementation(async ({ expectedChallenge }) => {
      await (expectedChallenge as (challenge: string) => boolean)('signed-challenge');
      return {
        verified: true,
        registrationInfo: {
          credential: { id: 'credential', publicKey: new Uint8Array([1]), counter: 0 },
        },
      } as never;
    });

    const moduleRef = await Test.createTestingModule({
      providers: [
        PasskeysService,
        { provide: ConfigService, useValue: { getOrThrow: () => 'https://app.example.com' } },
        { provide: PasskeysRepository, useValue: repository },
        { provide: AuthService, useValue: authService },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    passkeys = moduleRef.get(PasskeysService);
  });

  describe('login', () => {
    it('starts a session for a verified passkey', async () => {
      await expect(passkeys.login(loginDto, {})).resolves.toMatchObject({ accessToken: 'access' });

      expect(library.verifyAuthenticationResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          expectedOrigin: 'https://app.example.com',
          expectedRPID: 'app.example.com',
          requireUserVerification: true,
        }),
      );
      expect(repository.consumeChallenge).toHaveBeenCalledWith('signed-challenge', 'LOGIN', null);
      expect(repository.recordUse).toHaveBeenCalledWith('passkey-id', 4n, 5);
    });

    it.each<[string, () => void]>([
      ['the passkey is unknown', () => repository.findForLogin.mockResolvedValue(null)],
      [
        'the signature is not verified',
        () =>
          library.verifyAuthenticationResponse.mockResolvedValue({ verified: false } as never),
      ],
      [
        'the response is malformed',
        () => library.verifyAuthenticationResponse.mockRejectedValue(new Error('bad response')),
      ],
      [
        'the challenge was already used or expired',
        () => repository.consumeChallenge.mockResolvedValue(false),
      ],
      [
        'the passkey was removed or used at the same time',
        () => repository.recordUse.mockResolvedValue(false),
      ],
      [
        'the account is blocked',
        () =>
          repository.findForLogin.mockResolvedValue({
            ...passkey,
            user: { status: 'BLOCKED', lockedUntil: null },
          }),
      ],
      ['the account changed meanwhile', () => authService.startSession.mockResolvedValue(null)],
    ])('gives the same answer when %s', async (_reason, arrange) => {
      arrange();
      const login = passkeys.login(loginDto, {});
      await expect(login).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(login).rejects.toThrow('This passkey could not be verified');
      expect(audit.record).toHaveBeenCalledWith('auth.login.failed', expect.anything());
    });

    it('rejects a credential id that is not text without querying for it', async () => {
      const dto = { response: { id: { not: 'x' } } } as unknown as PasskeyLoginDto;
      await expect(passkeys.login(dto, {})).rejects.toBeInstanceOf(UnauthorizedException);
      expect(repository.findForLogin).not.toHaveBeenCalled();
    });

    it('does not get around an account lock', async () => {
      repository.findForLogin.mockResolvedValue({
        ...passkey,
        user: { status: 'ACTIVE', lockedUntil: new Date(Date.now() + 60_000) },
      });
      await expect(passkeys.login(loginDto, {})).rejects.toMatchObject({ status: 423 });
      expect(authService.startSession).not.toHaveBeenCalled();
    });

    it('does not report a database failure as a bad passkey', async () => {
      repository.consumeChallenge.mockRejectedValue(new Error('database down'));
      await expect(passkeys.login(loginDto, {})).rejects.toThrow('database down');
    });
  });

  describe('registration', () => {
    it('requires the current password first', async () => {
      authService.assertCurrentPassword.mockRejectedValue(new UnauthorizedException());
      await expect(
        passkeys.registrationOptions({ currentPassword: 'wrong' }, actor),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(repository.saveChallenge).not.toHaveBeenCalled();
    });

    it('saves the passkey under a trimmed name', async () => {
      repository.create.mockResolvedValue({ id: 'passkey-id', name: 'My iPhone' });
      await passkeys.register(registerDto, actor);
      expect(repository.consumeChallenge).toHaveBeenCalledWith(
        'signed-challenge',
        'REGISTRATION',
        'user-id',
      );
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user-id', name: 'My iPhone', transports: [] }),
        expect.objectContaining({ actorUserId: 'user-id' }),
      );
    });

    it('rejects a challenge that was not issued to this user', async () => {
      repository.consumeChallenge.mockResolvedValue(false);
      await expect(passkeys.register(registerDto, actor)).rejects.toMatchObject({ status: 400 });
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('reports a passkey that is already registered', async () => {
      repository.create.mockRejectedValue(new UniqueConstraintViolation());
      await expect(passkeys.register(registerDto, actor)).rejects.toMatchObject({ status: 409 });
    });
  });

  it('reports a passkey that does not belong to the user as not found', async () => {
    repository.remove.mockResolvedValue(false);
    await expect(passkeys.remove('other-id', actor)).rejects.toMatchObject({ status: 404 });
    expect(repository.remove).toHaveBeenCalledWith('other-id', 'user-id', expect.anything());
  });
});
