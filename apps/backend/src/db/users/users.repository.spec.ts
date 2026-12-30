import { UserStatus } from '@prisma/client';
import { AuditRepository } from '../audit/audit.repository';
import { PrismaService } from '../prisma/prisma.service';
import { UsersRepository } from './users.repository';

describe('UsersRepository', () => {
  const transaction = {
    $queryRaw: jest.fn(),
    user: { findFirst: jest.fn(), count: jest.fn(), update: jest.fn() },
    refreshToken: { updateMany: jest.fn() },
  };
  const audit = { record: jest.fn() };
  const users = new UsersRepository(
    {
      $transaction: (operation: (tx: typeof transaction) => Promise<unknown>) =>
        operation(transaction),
    } as unknown as PrismaService,
    audit as unknown as AuditRepository,
  );
  const change = { id: 'user-id', actorId: 'actor-id', context: {} };
  const activeSuperAdmin = {
    status: UserStatus.ACTIVE,
    email: 'a@example.com',
    roles: [{ role: { isSuperAdmin: true } }],
  };

  beforeEach(() => {
    jest.resetAllMocks();
    transaction.user.findFirst.mockResolvedValue(activeSuperAdmin);
  });

  it('protects the last active super-admin from deactivation and deletion', async () => {
    transaction.user.count.mockResolvedValue(1);

    await expect(
      users.update({ ...change, data: { status: UserStatus.BLOCKED }, fields: ['status'] }),
    ).resolves.toEqual({ status: 'last_active_super_admin' });
    await expect(users.softDelete(change)).resolves.toBe('last_active_super_admin');
    expect(transaction.user.update).not.toHaveBeenCalled();
  });

  it('ends all sessions and records an audit entry when deleting', async () => {
    transaction.user.count.mockResolvedValue(2);

    await expect(users.softDelete(change)).resolves.toBe('deleted');
    expect(transaction.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-id', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(audit.record).toHaveBeenCalledWith('users.deleted', expect.anything(), transaction);
  });

  it('keeps sessions when only profile details change', async () => {
    await users.update({ ...change, data: { firstName: 'New' }, fields: ['firstName'] });
    expect(transaction.refreshToken.updateMany).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledTimes(1);
  });
});
