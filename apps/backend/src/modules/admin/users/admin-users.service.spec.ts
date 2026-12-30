import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { UserStatus } from '@prisma/client';
import { UsersRepository } from '../../../db/users/users.repository';
import { PasswordHasher } from '../../auth/password-hasher.service';
import { RbacService } from '../../rbac/rbac.service';
import { AdminUsersService } from './admin-users.service';
import { UpdateUserDto } from './dto/request/update-user.dto';

describe('AdminUsersService', () => {
  const repository = {
    list: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
    findPermissionTarget: jest.fn(),
    replacePermissions: jest.fn(),
  };
  const rbac = {
    assertCanManageUser: jest.fn(),
    assertCanChangeAccess: jest.fn(),
    assertCanDelegatePermissions: jest.fn(),
  };
  const users = new AdminUsersService(
    repository as unknown as UsersRepository,
    rbac as unknown as RbacService,
    {} as PasswordHasher,
  );
  const actor = { userId: 'actor-id' };

  beforeEach(() => jest.resetAllMocks());

  it('passes the role and status filters to the query', async () => {
    repository.list.mockResolvedValue({ data: [], total: 0 });

    await users.list({ page: 1, limit: 25, role: 'DELIVERY_USER', status: UserStatus.INACTIVE });

    expect(repository.list).toHaveBeenCalledWith({
      page: 1,
      limit: 25,
      roleCode: 'DELIVERY_USER',
      status: UserStatus.INACTIVE,
    });
  });

  it('requires authority over overrides that a replacement removes', async () => {
    repository.findPermissionTarget.mockResolvedValue({
      roles: [],
      permissionOverrides: [{ permission: { name: 'users:create' } }],
    });
    rbac.assertCanDelegatePermissions.mockRejectedValue(new ForbiddenException());

    await expect(
      users.replacePermissions('user-id', { permissions: [] }, actor),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(rbac.assertCanDelegatePermissions).toHaveBeenCalledWith('actor-id', ['users:create']);
    expect(repository.replacePermissions).not.toHaveBeenCalled();
  });

  describe('update', () => {
    const parse = (body: unknown): Promise<UpdateUserDto> =>
      new ValidationPipe({ transform: true }).transform(body, {
        type: 'body',
        metatype: UpdateUserDto,
      });

    it('rejects an update with no fields', async () => {
      await expect(users.update('user-id', await parse({}), actor)).rejects.toThrow(
        'At least one field is required',
      );
      expect(repository.update).not.toHaveBeenCalled();
    });

    it('accepts null only for the email', async () => {
      await expect(parse({ email: null })).resolves.toEqual({ email: null });
      await expect(parse({ theme: null })).rejects.toThrow();
      await expect(parse({ status: null })).rejects.toThrow();
    });

    it('blocks changing your own status', async () => {
      await expect(
        users.update('actor-id', { status: UserStatus.INACTIVE }, actor),
      ).rejects.toThrow('your own status');
      expect(repository.update).not.toHaveBeenCalled();
    });

    it('does not write when the actor may not manage the user', async () => {
      rbac.assertCanManageUser.mockRejectedValue(new ForbiddenException());
      await expect(
        users.update('user-id', { status: UserStatus.BLOCKED }, actor),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.update).not.toHaveBeenCalled();
    });

    it.each([
      ['last_active_super_admin', ConflictException],
      ['not_found', NotFoundException],
    ])('maps the %s result to an error', async (status, exception) => {
      repository.update.mockResolvedValue({ status });
      await expect(
        users.update('user-id', { status: UserStatus.BLOCKED }, actor),
      ).rejects.toBeInstanceOf(exception);
    });
  });

  describe('delete', () => {
    it('blocks deleting your own account', async () => {
      await expect(users.delete('actor-id', actor)).rejects.toThrow('your own account');
      expect(repository.softDelete).not.toHaveBeenCalled();
    });

    it('does not delete when the actor may not manage the user', async () => {
      rbac.assertCanManageUser.mockRejectedValue(new ForbiddenException());
      await expect(users.delete('user-id', actor)).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.softDelete).not.toHaveBeenCalled();
    });

    it.each([
      ['last_active_super_admin', ConflictException],
      ['not_found', NotFoundException],
    ])('maps the %s result to an error', async (result, exception) => {
      repository.softDelete.mockResolvedValue(result);
      await expect(users.delete('user-id', actor)).rejects.toBeInstanceOf(exception);
    });
  });
});
