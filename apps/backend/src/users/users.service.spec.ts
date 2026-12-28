import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserStatus } from '@prisma/client';
import { UsersRepository } from '../db/users/users.repository';
import { PasswordHasher } from '../auth/password-hasher.service';
import { RbacService } from '../rbac/rbac.service';
import { UsersService } from './users.service';

describe('UsersService', () => {
  it('maps the last-super-admin repository invariant to a conflict', async () => {
    const repository = {
      updateStatus: jest
        .fn()
        .mockResolvedValue({ status: 'last_active_super_admin' }),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: UsersRepository, useValue: repository },
        { provide: RbacService, useValue: { assertCanManageUser: jest.fn() } },
        { provide: PasswordHasher, useValue: {} },
      ],
    }).compile();

    await expect(
      moduleRef.get(UsersService).updateStatus(
        'actor-id',
        'user-id',
        UserStatus.BLOCKED,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('requires authority over overrides that a replacement removes', async () => {
    const repository = {
      findPermissionTarget: jest.fn().mockResolvedValue({
        roles: [],
        permissionOverrides: [{ permission: { name: 'users:create' } }],
      }),
      replacePermissions: jest.fn(),
    };
    const rbac = {
      assertCanChangeAccess: jest.fn(),
      assertCanDelegatePermissions: jest.fn().mockRejectedValue(new ForbiddenException()),
    };
    const users = new UsersService(
      repository as unknown as UsersRepository,
      rbac as unknown as RbacService,
      {} as PasswordHasher,
    );

    await expect(
      users.replacePermissions('actor-id', 'user-id', { permissions: [] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(rbac.assertCanDelegatePermissions).toHaveBeenCalledWith('actor-id', ['users:create']);
    expect(repository.replacePermissions).not.toHaveBeenCalled();
  });
});
