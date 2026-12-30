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

  it('blocks changing your own access unless you are a super-admin', async () => {
    await expect(rbac.assertCanChangeAccess('actor', 'actor')).rejects.toThrow('your own');
    repository.findSuperAdminRole.mockResolvedValue({ userId: 'actor' });
    await expect(rbac.assertCanChangeAccess('actor', 'actor')).resolves.toBeUndefined();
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
      ['the super-admin role', { ...role, isSuperAdmin: true }, 'Only a super-admin'],
      ['a role with admin permissions', adminRole, 'Only a super-admin'],
    ])('rejects %s', async (_case, candidate, message) => {
      repository.findRolesByIds.mockResolvedValue([candidate]);
      await expect(rbac.getAssignableRoles('actor', ['role-id'])).rejects.toThrow(message);
    });

    it('rejects an unknown role', async () => {
      repository.findRolesByIds.mockResolvedValue([]);
      await expect(rbac.getAssignableRoles('actor', ['role-id'])).rejects.toThrow('not found');
    });
  });
});
