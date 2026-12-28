import { Test } from '@nestjs/testing';
import { PermissionEffect } from '@prisma/client';
import { RbacRepository } from '../db/rbac/rbac.repository';
import { RbacService } from './rbac.service';

describe('RbacService', () => {
  let rbac: RbacService;
  const findOverrides = jest.fn();
  const findRoleGrant = jest.fn();
  const findSuperAdminRole = jest.fn();
  const findUserAccess = jest.fn();

  beforeEach(async () => {
    findOverrides.mockReset();
    findRoleGrant.mockReset();
    findSuperAdminRole.mockReset().mockResolvedValue(null);
    findUserAccess.mockReset();
    const repository = {
      findUserOverrides: findOverrides,
      findRoleGrant,
      findUserRole: jest.fn(),
      findSuperAdminRole,
      findUserAccess,
      findRoleForDelegation: jest.fn(),
      findRolesByIds: jest.fn(),
      listRoles: jest.fn(),
      listPermissions: jest.fn(),
      createRole: jest.fn(),
      updateRole: jest.fn(),
      replaceRolePermissions: jest.fn(),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        RbacService,
        { provide: RbacRepository, useValue: repository },
      ],
    }).compile();
    rbac = moduleRef.get(RbacService);
  });

  it('lets a user DENY override a role GRANT', async () => {
    findOverrides.mockResolvedValue([
      { effect: PermissionEffect.DENY, permission: { name: 'deliveries:read' } },
    ]);

    await expect(rbac.hasPermission('user-id', 'deliveries:read')).resolves.toBe(false);
    expect(findRoleGrant).not.toHaveBeenCalled();
  });

  it('uses role grants when there is no user override', async () => {
    findOverrides.mockResolvedValue([]);
    findRoleGrant.mockResolvedValue({ roleId: 'role-id' });

    await expect(rbac.hasPermission('user-id', 'deliveries:read')).resolves.toBe(true);
  });

  it('honors an explicit user GRANT without requiring a role grant', async () => {
    findOverrides.mockResolvedValue([
      { effect: PermissionEffect.GRANT, permission: { name: 'deliveries:read' } },
    ]);

    await expect(rbac.hasPermission('user-id', 'deliveries:read')).resolves.toBe(true);
    expect(findRoleGrant).not.toHaveBeenCalled();
  });

  it('blocks managing a super-admin or a user with greater access', async () => {
    findOverrides.mockResolvedValue([]);
    findRoleGrant.mockResolvedValue({ roleId: 'role-id' });
    findUserAccess.mockResolvedValue({
      roles: [{ role: { isSuperAdmin: true, permissions: [] } }],
      permissionOverrides: [],
    });
    await expect(rbac.assertCanManageUser('actor', 'target')).rejects.toThrow('greater access');

    findRoleGrant.mockResolvedValue(null);
    findUserAccess.mockResolvedValue({
      roles: [],
      permissionOverrides: [{ permission: { name: 'roles:manage' } }],
    });
    await expect(rbac.assertCanManageUser('actor', 'target')).rejects.toThrow('greater access');
  });

  it('blocks changing your own access unless you are a super-admin', async () => {
    await expect(rbac.assertCanChangeAccess('actor', 'actor')).rejects.toThrow('your own');
    findSuperAdminRole.mockResolvedValue({ userId: 'actor' });
    await expect(rbac.assertCanChangeAccess('actor', 'actor')).resolves.toBeUndefined();
  });
});
