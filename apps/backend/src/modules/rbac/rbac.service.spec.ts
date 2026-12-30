import { PermissionEffect } from '@prisma/client';
import { RbacRepository } from '../../db/rbac/rbac.repository';
import { RbacService } from './rbac.service';

describe('RbacService', () => {
  const repository = {
    findUserOverrides: jest.fn(),
    findRoleGrant: jest.fn(),
    findSuperAdminRole: jest.fn(),
    findUserAccess: jest.fn(),
    findRolesByIds: jest.fn(),
    findPermissionSources: jest.fn(),
    findRoleByCode: jest.fn(),
    listPermissions: jest.fn(),
  };
  const rbac = new RbacService(repository as unknown as RbacRepository);

  beforeEach(() => {
    jest.resetAllMocks();
    repository.findUserOverrides.mockResolvedValue([]);
    repository.findRoleGrant.mockResolvedValue(null);
    repository.findSuperAdminRole.mockResolvedValue(null);
  });

  it('lets a user DENY override a role GRANT', async () => {
    repository.findUserOverrides.mockResolvedValue([
      { effect: PermissionEffect.DENY, permission: { name: 'deliveries:read' } },
    ]);

    await expect(rbac.hasPermission('user-id', 'deliveries:read')).resolves.toBe(false);
    expect(repository.findRoleGrant).not.toHaveBeenCalled();
  });

  it('uses role grants when there is no user override', async () => {
    repository.findRoleGrant.mockResolvedValue({ roleId: 'role-id' });
    await expect(rbac.hasPermission('user-id', 'deliveries:read')).resolves.toBe(true);
  });

  it('honors an explicit user GRANT without requiring a role grant', async () => {
    repository.findUserOverrides.mockResolvedValue([
      { effect: PermissionEffect.GRANT, permission: { name: 'deliveries:read' } },
    ]);

    await expect(rbac.hasPermission('user-id', 'deliveries:read')).resolves.toBe(true);
    expect(repository.findRoleGrant).not.toHaveBeenCalled();
  });

  describe('assertCanManageUser', () => {
    const superAdmin = {
      roles: [{ role: { isSuperAdmin: true, permissions: [] } }],
      permissionOverrides: [],
    };
    const subAdmin = {
      roles: [
        { role: { isSuperAdmin: false, permissions: [{ permission: { name: 'users:read' } }] } },
      ],
      permissionOverrides: [],
    };
    const adminByOverride = {
      roles: [],
      permissionOverrides: [{ permission: { name: 'roles:manage' } }],
    };
    const deliveryUser = {
      roles: [
        {
          role: { isSuperAdmin: false, permissions: [{ permission: { name: 'deliveries:read' } }] },
        },
      ],
      permissionOverrides: [],
    };

    it.each([
      ['a super-admin', superAdmin],
      ['a sub-admin', subAdmin],
      ['an admin by permission override', adminByOverride],
    ])('stops a sub-admin managing %s', async (_case, target) => {
      repository.findRoleGrant.mockResolvedValue({ roleId: 'role-id' });
      repository.findUserAccess.mockResolvedValue(target);
      await expect(rbac.assertCanManageUser('actor', 'target')).rejects.toThrow(
        'Only a super-admin can manage an admin user',
      );
    });

    it('lets a sub-admin manage a delivery user only with at least equal access', async () => {
      repository.findUserAccess.mockResolvedValue(deliveryUser);
      await expect(rbac.assertCanManageUser('actor', 'target')).rejects.toThrow('greater access');

      repository.findRoleGrant.mockResolvedValue({ roleId: 'role-id' });
      await expect(rbac.assertCanManageUser('actor', 'target')).resolves.toBeUndefined();
    });

    it('lets a super-admin manage an admin', async () => {
      repository.findSuperAdminRole.mockResolvedValue({ userId: 'actor' });
      repository.findUserAccess.mockResolvedValue(superAdmin);
      await expect(rbac.assertCanManageUser('actor', 'target')).resolves.toBeUndefined();
    });
  });

  it('lets only a super-admin delegate admin permissions', async () => {
    repository.findRoleGrant.mockResolvedValue({ roleId: 'role-id' });
    await expect(rbac.assertCanDelegatePermissions('actor', ['users:read'])).rejects.toThrow(
      'admin permissions',
    );
    await expect(
      rbac.assertCanDelegatePermissions('actor', ['deliveries:read']),
    ).resolves.toBeUndefined();

    repository.findSuperAdminRole.mockResolvedValue({ userId: 'actor' });
    await expect(
      rbac.assertCanDelegatePermissions('actor', ['users:read']),
    ).resolves.toBeUndefined();
  });

  it('never lets the * permission be granted', () => {
    expect(() => rbac.assertNotFullAccess(['users:read', '*'])).toThrow('* permission');
    expect(() => rbac.assertNotFullAccess(['users:read'])).not.toThrow();
  });

  it('blocks changing your own access unless you are a super-admin', async () => {
    await expect(rbac.assertCanChangeAccess('actor', 'actor')).rejects.toThrow('your own');
    repository.findSuperAdminRole.mockResolvedValue({ userId: 'actor' });
    await expect(rbac.assertCanChangeAccess('actor', 'actor')).resolves.toBeUndefined();
  });

  describe('sub-admin permissions', () => {
    const named = (...names: string[]) => names.map((name) => ({ permission: { name } }));
    const subAdminRole = {
      id: 'sub-admin-role',
      code: 'SUB_ADMIN',
      isActive: true,
      isSuperAdmin: false,
      permissions: named('users:read', 'deliveries:read'),
    };
    const holding = (roleNames: string[], overrides: { name: string; effect: string }[] = []) =>
      repository.findPermissionSources.mockResolvedValue({
        roles: [{ role: { permissions: named(...roleNames) } }],
        permissionOverrides: overrides.map(({ name, effect }) => ({
          effect,
          permission: { name },
        })),
      });

    beforeEach(() => {
      repository.listPermissions.mockResolvedValue(
        ['*', 'admins:create', 'deliveries:read', 'merchants:read', 'users:read'].map((name) => ({
          id: `id-of-${name}`,
          name,
          description: null,
        })),
      );
      repository.findRoleByCode.mockResolvedValue(subAdminRole);
      repository.findRolesByIds.mockResolvedValue([subAdminRole]);
      repository.findRoleGrant.mockResolvedValue({ roleId: 'actor-role' });
    });
    const newSubAdmin = (names?: string[]) => rbac.getNewUserAccess('actor', 'SUB_ADMIN', names);

    it('needs a different permission for sub-admins than for other roles', async () => {
      repository.findRoleGrant.mockImplementation((_id: string, names: string[]) =>
        names.includes('users:assign-role') ? { roleId: 'actor-role' } : null,
      );
      await expect(newSubAdmin([])).rejects.toThrow('Insufficient permissions');

      repository.findRoleGrant.mockImplementation((_id: string, names: string[]) =>
        names.includes('admins:create') ? { roleId: 'actor-role' } : null,
      );
      await expect(rbac.getNewUserAccess('actor', 'DELIVERY_USER')).rejects.toThrow(
        'Insufficient permissions',
      );
    });

    it('takes chosen permissions for sub-admins only, and always', async () => {
      await expect(newSubAdmin()).rejects.toThrow('required for a sub-admin');
      await expect(rbac.getNewUserAccess('actor', 'DELIVERY_USER', [])).rejects.toThrow(
        'required for a sub-admin',
      );
    });

    it('gives other new users the role alone, after checking it', async () => {
      const role = { ...subAdminRole, id: 'driver', code: 'DELIVERY_USER', permissions: [] };
      repository.findRoleByCode.mockResolvedValue(role);
      repository.findRolesByIds.mockResolvedValue([role]);
      await expect(rbac.getNewUserAccess('actor', 'DELIVERY_USER')).resolves.toEqual({
        role: { id: 'driver', code: 'DELIVERY_USER', isSuperAdmin: false },
        overrides: [],
      });

      repository.findRolesByIds.mockResolvedValue([{ ...role, isSuperAdmin: true }]);
      await expect(rbac.getNewUserAccess('actor', 'SUPER_ADMIN')).rejects.toThrow('anyone else');
      repository.findRoleByCode.mockResolvedValue(null);
      await expect(rbac.getNewUserAccess('actor', 'UNKNOWN')).rejects.toThrow('Role not found');
    });

    it('combines roles and overrides, with DENY first', async () => {
      holding(
        ['users:read', 'deliveries:read'],
        [
          { name: 'users:read', effect: 'DENY' },
          { name: 'merchants:read', effect: 'GRANT' },
        ],
      );
      await expect(rbac.getPermissions('user')).resolves.toEqual([
        'deliveries:read',
        'merchants:read',
      ]);

      repository.findPermissionSources.mockResolvedValue(null);
      await expect(rbac.getPermissions('deleted')).resolves.toEqual([]);
    });

    it('gives exactly the requested permissions through overrides', async () => {
      holding(['*']);
      repository.findSuperAdminRole.mockResolvedValue({ userId: 'actor' });
      await expect(newSubAdmin(['deliveries:read', 'admins:create'])).resolves.toEqual({
        role: { id: 'sub-admin-role', code: 'SUB_ADMIN', isSuperAdmin: false },
        overrides: [
          { id: 'id-of-admins:create', name: 'admins:create', effect: 'GRANT' },
          { id: 'id-of-users:read', name: 'users:read', effect: 'DENY' },
        ],
      });
    });

    it('stops a sub-admin giving more than they hold, or the right to create admins', async () => {
      holding(['admins:create', 'users:read']);
      for (const name of ['deliveries:read', 'admins:create', '*', 'unknown:action']) {
        await expect(newSubAdmin([name])).rejects.toThrow('you cannot give them');
      }
      // The role's own permissions that the actor lacks are taken away.
      const { overrides } = await newSubAdmin(['users:read']);
      expect(overrides).toEqual([
        { id: 'id-of-deliveries:read', name: 'deliveries:read', effect: 'DENY' },
      ]);
    });

    it('refuses when the Sub Admin role is inactive', async () => {
      repository.findRoleByCode.mockResolvedValue({ ...subAdminRole, isActive: false });
      await expect(newSubAdmin([])).rejects.toThrow('missing or inactive');
    });
  });

  describe('getAssignableRoles', () => {
    const role = {
      id: 'role-id',
      code: 'MANAGER',
      isActive: true,
      isSuperAdmin: false,
      permissions: [{ permission: { name: 'deliveries:read' } }],
    };
    const adminRole = { ...role, permissions: [{ permission: { name: 'users:read' } }] };

    it('returns roles whose permissions the actor holds', async () => {
      repository.findRolesByIds.mockResolvedValue([role]);
      repository.findRoleGrant.mockResolvedValue({ roleId: 'actor-role' });
      await expect(rbac.getAssignableRoles('actor', ['role-id'])).resolves.toEqual([
        { id: 'role-id', code: 'MANAGER', isSuperAdmin: false },
      ]);
    });

    it.each([
      ['a role with permissions the actor lacks', role, 'cannot delegate role'],
      ['an inactive role', { ...role, isActive: false }, 'inactive'],
      ['a role with admin permissions', adminRole, 'Only a super-admin'],
      [
        'the Account Admin role',
        { ...role, permissions: [{ permission: { name: 'account:read' } }] },
        'Only a super-admin',
      ],
    ])('rejects %s', async (_case, candidate, message) => {
      repository.findRolesByIds.mockResolvedValue([candidate]);
      await expect(rbac.getAssignableRoles('actor', ['role-id'])).rejects.toThrow(message);
    });

    it('lets a super-admin assign admin roles, but never the super-admin role', async () => {
      repository.findSuperAdminRole.mockResolvedValue({ userId: 'actor' });
      repository.findRoleGrant.mockResolvedValue({ roleId: 'actor-role' });
      repository.findRolesByIds.mockResolvedValue([adminRole]);
      await expect(rbac.getAssignableRoles('actor', ['role-id'])).resolves.toHaveLength(1);

      repository.findRolesByIds.mockResolvedValue([{ ...role, isSuperAdmin: true }]);
      await expect(rbac.getAssignableRoles('actor', ['role-id'])).rejects.toThrow('anyone else');

      repository.findRolesByIds.mockResolvedValue([
        { ...role, permissions: [{ permission: { name: '*' } }] },
      ]);
      await expect(rbac.getAssignableRoles('actor', ['role-id'])).rejects.toThrow('* permission');
    });

    it('rejects an unknown role', async () => {
      repository.findRolesByIds.mockResolvedValue([]);
      await expect(rbac.getAssignableRoles('actor', ['role-id'])).rejects.toThrow('not found');
    });
  });
});
