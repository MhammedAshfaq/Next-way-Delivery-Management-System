import { Test } from '@nestjs/testing';
import { UserStatus } from '@prisma/client';
import { AuditRepository } from '../audit/audit.repository';
import { PrismaService } from '../prisma/prisma.service';
import { AuthRepository, RefreshSession } from './auth.repository';

describe('AuthRepository', () => {
  it.each([
    ['admin', { username: 'admin', deletedAt: null }],
    ['admin@example.com', { email: 'admin@example.com', deletedAt: null }],
  ])('finds the user signing in as %s', async (usernameOrEmail, where) => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthRepository,
        { provide: PrismaService, useValue: { user: { findFirst } } },
        { provide: AuditRepository, useValue: {} },
      ],
    }).compile();

    await moduleRef.get(AuthRepository).findLoginUser(usernameOrEmail);

    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({ where }));
  });

  it('rotates an active refresh session', async () => {
    const transaction = {
      ...lockedActiveUser(),
      refreshToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(),
        update: jest.fn(),
      },
    };
    const prisma = {
      $transaction: jest.fn(
        (operation: (tx: typeof transaction) => Promise<unknown>) =>
          operation(transaction),
      ),
    };
    const audit = { record: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthRepository,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditRepository, useValue: audit },
      ],
    }).compile();
    const existing = activeSession();
    const expiresAt = new Date(Date.now() + 60_000);

    await expect(
      moduleRef.get(AuthRepository).rotateRefreshSession({
        existing,
        nextId: 'next-id',
        nextHash: 'next-hash',
        expiresAt,
        session: { deviceName: 'phone' },
      }),
    ).resolves.toBe('rotated');

    expect(transaction.refreshToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        id: 'next-id',
        tokenHash: 'next-hash',
        familyId: existing.familyId,
        expiresAt,
      }),
    });
    expect(transaction.refreshToken.update).toHaveBeenCalledWith({
      where: { id: existing.id },
      data: { replacedById: 'next-id' },
    });
    expect(audit.record).toHaveBeenCalledWith(
      'auth.token.refreshed',
      expect.objectContaining({ actorUserId: existing.userId }),
      transaction,
    );
  });

  it('revokes an active token family when a revoked token is reused', async () => {
    const transaction = {
      ...lockedActiveUser(),
      refreshToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(),
        update: jest.fn(),
      },
    };
    const prisma = {
      $transaction: jest.fn(
        (operation: (tx: typeof transaction) => Promise<unknown>) =>
          operation(transaction),
      ),
    };
    const audit = { record: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthRepository,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditRepository, useValue: audit },
      ],
    }).compile();
    const existing = { ...activeSession(), revokedAt: new Date() };

    await expect(
      moduleRef.get(AuthRepository).rotateRefreshSession({
        existing,
        nextId: 'next-id',
        nextHash: 'next-hash',
        expiresAt: new Date(Date.now() + 60_000),
        session: {},
      }),
    ).resolves.toBe('reused');

    expect(transaction.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(transaction.refreshToken.create).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(
      'auth.refresh.reuse_detected',
      expect.objectContaining({
        targetUserId: existing.userId,
        metadata: { familyId: existing.familyId },
      }),
      transaction,
    );
  });

  describe('account state', () => {
    const updateMany = jest.fn();
    const create = jest.fn();
    const client = { user: { updateMany }, refreshToken: { create } };
    let repository: AuthRepository;

    beforeEach(() => {
      updateMany.mockReset().mockResolvedValue({ count: 1 });
      create.mockReset();
      repository = new AuthRepository(
        {
          ...client,
          $transaction: (operation: (tx: typeof client) => Promise<unknown>) => operation(client),
        } as unknown as PrismaService,
        { record: jest.fn() } as unknown as AuditRepository,
      );
    });

    it('clears an expired lock before counting a new failure', async () => {
      await repository.recordFailedLogin('user-id', 5, 60_000);
      expect(updateMany.mock.calls[0][0]).toEqual({
        where: { id: 'user-id', lockedUntil: { lte: expect.any(Date) } },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
      expect(updateMany.mock.calls[1][0].data).toEqual({ failedLoginAttempts: { increment: 1 } });
    });

    it('creates no session when the account changed after password verification', async () => {
      updateMany.mockResolvedValue({ count: 0 });
      await expect(
        repository.issueTokens({
          userId: 'user-id',
          passwordHash: 'old-hash',
          tokenHash: 'token-hash',
          familyId: 'family-id',
          expiresAt: new Date(),
          session: {},
          eventType: 'auth.login.succeeded',
        }),
      ).resolves.toBe(false);
      expect(updateMany.mock.calls[0][0].where.passwordHash).toBe('old-hash');
      expect(create).not.toHaveBeenCalled();
    });

    it('enforces the password reset cooldown', async () => {
      updateMany.mockResolvedValue({ count: 0 });
      const expiresAt = new Date(3_600_000);
      await expect(
        repository.savePasswordResetToken('user-id', 'hash', expiresAt, 60_000),
      ).resolves.toBe(false);
      expect(updateMany.mock.calls[0][0].where.OR).toEqual([
        { passwordResetExpiresAt: null },
        { passwordResetExpiresAt: { lte: new Date(3_540_000) } },
      ]);
    });
  });
});

function activeSession(): RefreshSession {
  return {
    id: 'refresh-id',
    userId: 'user-id',
    tokenHash: 'token-hash',
    familyId: 'family-id',
    replacedById: null,
    deviceName: null,
    userAgent: null,
    ipAddress: null,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null,
  };
}

function lockedActiveUser() {
  return {
    $queryRaw: jest.fn().mockResolvedValue([]),
    user: {
      findUnique: jest.fn().mockResolvedValue({ status: UserStatus.ACTIVE, deletedAt: null }),
    },
  };
}
