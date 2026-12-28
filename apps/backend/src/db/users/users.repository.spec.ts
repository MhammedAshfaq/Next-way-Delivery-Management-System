import { Test } from '@nestjs/testing';
import { UserStatus } from '@prisma/client';
import { AuditRepository } from '../audit/audit.repository';
import { PrismaService } from '../prisma/prisma.service';
import { UsersRepository } from './users.repository';

describe('UsersRepository', () => {
  it('prevents deactivation of the last active super-admin', async () => {
    const transaction = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      user: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'user-id',
          status: UserStatus.ACTIVE,
          roles: [{ role: { isSuperAdmin: true } }],
        }),
        count: jest.fn().mockResolvedValue(1),
        update: jest.fn(),
      },
    };
    const prisma = {
      $transaction: jest.fn(
        (operation: (tx: typeof transaction) => Promise<unknown>) =>
          operation(transaction),
      ),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersRepository,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditRepository, useValue: { record: jest.fn() } },
      ],
    }).compile();

    await expect(
      moduleRef.get(UsersRepository).updateStatus({
        id: 'user-id',
        status: UserStatus.BLOCKED,
        actorId: 'actor-id',
        context: {},
      }),
    ).resolves.toEqual({ status: 'last_active_super_admin' });
    expect(transaction.user.update).not.toHaveBeenCalled();
  });
});
