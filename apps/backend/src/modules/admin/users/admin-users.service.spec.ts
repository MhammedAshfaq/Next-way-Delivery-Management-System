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
import { CreateUserDto } from './dto/request/create-user.dto';
import { ListUsersDto } from './dto/request/list-users.dto';
import { UpdateUserDto } from './dto/request/update-user.dto';

describe('AdminUsersService', () => {
  const repository = {
    list: jest.fn(),
    findProfile: jest.fn(),
    findAdmin: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
    create: jest.fn(),
    replacePermissions: jest.fn(),
  };
  const rbac = {
    getPermissions: jest.fn(),
    assertCanManageUser: jest.fn(),
    assertCanChangeAccess: jest.fn(),
    assertCanDelegatePermissions: jest.fn(),
    getNewUserAccess: jest.fn(),
    getPermissionOverrides: jest.fn(),
  };
  const users = new AdminUsersService(
    repository as unknown as UsersRepository,
    rbac as unknown as RbacService,
    {} as PasswordHasher,
  );
  const actor = { userId: 'actor-id' };

  beforeEach(() => jest.resetAllMocks());

  it('passes the search, role, and status filters to the query', async () => {
    repository.list.mockResolvedValue({ data: [], total: 0 });

    await users.list(
      {
        pagination: { page: 1, pageSize: 25 },
        search: 'sara',
        role: 'DELIVERY_USER',
        status: UserStatus.INACTIVE,
      },
      actor,
    );

    expect(repository.list).toHaveBeenCalledWith({
      page: 1,
      pageSize: 25,
      search: 'sara',
      roleCode: 'DELIVERY_USER',
      status: UserStatus.INACTIVE,
    });
  });

  it('returns a user with their permissions and whether they are an admin', async () => {
    const user = { id: 'user-id', roles: [], permissionOverrides: [], passwordHash: 'secret' };
    repository.findProfile.mockResolvedValue(user);
    repository.findAdmin.mockResolvedValue(null);
    rbac.getPermissions.mockResolvedValue(['deliveries:read']);
    const details = await users.getById('user-id');
    expect(details).toMatchObject({ permissions: ['deliveries:read'], isAdmin: false });
    expect(details).not.toHaveProperty('passwordHash');

    repository.findAdmin.mockResolvedValue(user);
    await expect(users.getById('user-id')).resolves.toMatchObject({ isAdmin: true });

    repository.findProfile.mockResolvedValue(null);
    await expect(users.getById('user-id')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists users or admins, 20 per page, and leaves the caller out of the admins', async () => {
    const parse = (body: unknown): Promise<ListUsersDto> =>
      new ValidationPipe({ transform: true }).transform(body, {
        type: 'body',
        metatype: ListUsersDto,
      });
    repository.list.mockResolvedValue({ data: [], total: 0 });

    await expect(users.list(await parse({ type: 'admins' }), actor)).resolves.toEqual({
      items: [],
      page: 1,
      pageSize: 20,
      total: 0,
    });
    expect(repository.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ isAdmin: true, excludedId: 'actor-id' }),
    );
    await users.list(await parse({ type: 'users' }), actor);
    expect(repository.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ isAdmin: false, excludedId: undefined }),
    );
    await users.list(await parse({}), actor);
    expect(repository.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ isAdmin: undefined, excludedId: undefined }),
    );

    await expect(parse({ type: 'everyone' })).rejects.toThrow();
    await expect(parse({ search: 'x'.repeat(101) })).rejects.toThrow();
    await expect(parse({ pagination: { page: 2 } })).resolves.toMatchObject({
      pagination: { page: 2, pageSize: 20 },
    });
    for (const pagination of [{ pageSize: 101 }, { page: 0 }, { page: null }, null, [], 'x']) {
      await expect(parse({ pagination })).rejects.toThrow();
    }
  });

  it('creates nobody when the role or permissions are refused', async () => {
    rbac.getNewUserAccess.mockRejectedValue(new ForbiddenException());
    const dto = { role: 'SUB_ADMIN', permissionNames: ['*'] } as CreateUserDto;
    await expect(users.create(dto, actor)).rejects.toBeInstanceOf(ForbiddenException);
    expect(rbac.getNewUserAccess).toHaveBeenCalledWith('actor-id', 'SUB_ADMIN', ['*']);
    expect(repository.create).not.toHaveBeenCalled();
  });

  describe('replacePermissions', () => {
    const replace = () =>
      users.replacePermissions('user-id', { permissionNames: ['users:read'] }, actor);

    it('saves the differences from what the roles give', async () => {
      const overrides = [{ id: 'permission-id', name: 'users:read', effect: 'GRANT' }];
      const roles = [{ role: { id: 'role-id', isSuperAdmin: false } }];
      repository.findProfile.mockResolvedValue({ roles });
      rbac.getPermissionOverrides.mockResolvedValue(overrides);
      repository.replacePermissions.mockResolvedValue({ roles, permissionOverrides: [] });

      await replace();
      expect(rbac.getPermissionOverrides).toHaveBeenCalledWith(
        'actor-id',
        ['role-id'],
        ['users:read'],
      );
      expect(repository.replacePermissions).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'user-id', permissions: overrides, actorId: 'actor-id' }),
      );
    });

    it('refuses unknown users, super-admins, and actors without the authority', async () => {
      repository.findProfile.mockResolvedValueOnce(null);
      await expect(replace()).rejects.toBeInstanceOf(NotFoundException);

      repository.findProfile.mockResolvedValueOnce({ roles: [{ role: { isSuperAdmin: true } }] });
      await expect(replace()).rejects.toThrow('super-admin cannot be changed');

      repository.findProfile.mockResolvedValue({ roles: [] });
      rbac.assertCanChangeAccess.mockRejectedValueOnce(new ForbiddenException());
      await expect(replace()).rejects.toBeInstanceOf(ForbiddenException);
      rbac.assertCanDelegatePermissions.mockRejectedValueOnce(new ForbiddenException());
      await expect(replace()).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.replacePermissions).not.toHaveBeenCalled();
    });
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

    it('accepts a mobile number only together with a supported country code', async () => {
      await expect(
        parse({ mobileCountryCode: '+971', mobileNumber: '050 123-4567' }),
      ).resolves.toMatchObject({ mobileCountryCode: '+971', mobileNumber: '501234567' });
      await expect(parse({ firstName: 'Sara' })).resolves.toEqual({ firstName: 'Sara' });
      for (const body of [
        { mobileNumber: '501234567' },
        { mobileCountryCode: '+971' },
        { mobileCountryCode: '+971', mobileNumber: null },
        { mobileCountryCode: '+1', mobileNumber: '501234567' },
        { mobileCountryCode: '+971', mobileNumber: '+971501234567' },
        { mobileCountryCode: '+971', mobileNumber: '012' },
        { mobileCountryCode: '+971', mobileNumber: 501234567 },
      ]) {
        await expect(parse(body)).rejects.toThrow();
      }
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
