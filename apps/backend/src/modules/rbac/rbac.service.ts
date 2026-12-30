import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PermissionEffect } from '@prisma/client';
import { ERROR_MESSAGES } from '../../common/constants/messages.constants';
import { RbacRepository } from '../../db/rbac/rbac.repository';
import {
  AssignablePermission,
  AssignableRole,
  PermissionOverride,
} from '../../types/rbac/rbac.types';
import {
  CREATE_ADMINS_PERMISSION,
  isAdminPermission,
  SUB_ADMIN_ROLE_CODE,
} from './rbac.constants';

/** Decides what a user may do. Managing roles themselves is in AdminRolesService. */
@Injectable()
export class RbacService {
  constructor(private readonly rbacRepository: RbacRepository) {}

  async hasPermission(userId: string, permissionName: string): Promise<boolean> {
    const permissionNames = permissionName === '*' ? ['*'] : [permissionName, '*'];
    const overrides = await this.rbacRepository.findUserOverrides(userId, permissionNames);
    if (overrides.some(({ effect }) => effect === PermissionEffect.DENY)) {
      return false;
    }
    if (overrides.some(({ effect }) => effect === PermissionEffect.GRANT)) {
      return true;
    }
    return Boolean(await this.rbacRepository.findRoleGrant(userId, permissionNames));
  }

  async hasAllPermissions(userId: string, permissionNames: string[]): Promise<boolean> {
    for (const permissionName of permissionNames) {
      if (!(await this.hasPermission(userId, permissionName))) {
        return false;
      }
    }
    return true;
  }

  /** Every registered permission the user holds, by the same rules as hasPermission. */
  async getPermissions(userId: string): Promise<string[]> {
    const [sources, registered] = await Promise.all([
      this.rbacRepository.findPermissionSources(userId),
      this.rbacRepository.listPermissions(),
    ]);
    if (!sources) {
      return [];
    }
    const fromRoles = new Set(
      sources.roles.flatMap(({ role }) => role.permissions.map(({ permission }) => permission.name)),
    );
    const withEffect = (wanted: PermissionEffect): Set<string> =>
      new Set(
        sources.permissionOverrides
          .filter(({ effect }) => effect === wanted)
          .map(({ permission }) => permission.name),
      );
    const denied = withEffect(PermissionEffect.DENY);
    const granted = withEffect(PermissionEffect.GRANT);
    const covers = (names: Set<string>, name: string): boolean => names.has(name) || names.has('*');
    return registered
      .map(({ name }) => name)
      .filter(
        (name) => !covers(denied, name) && (covers(granted, name) || covers(fromRoles, name)),
      );
  }

  /** What the actor may give a sub-admin: only what they hold themselves. */
  async listAssignablePermissions(actorId: string): Promise<AssignablePermission[]> {
    const [held, registered, role, actorIsSuperAdmin] = await Promise.all([
      this.getPermissions(actorId),
      this.rbacRepository.listPermissions(),
      this.rbacRepository.findRoleByCode(SUB_ADMIN_ROLE_CODE),
      this.isSuperAdmin(actorId),
    ]);
    const defaults = role?.permissions.map(({ permission }) => permission.name) ?? [];
    return registered
      .filter(
        ({ name }) =>
          name !== '*' &&
          held.includes(name) &&
          // Otherwise one sub-admin could spread the right to create admins.
          (actorIsSuperAdmin || name !== CREATE_ADMINS_PERMISSION),
      )
      .map(({ id, name, description }) => ({
        id,
        name,
        description,
        isDefault: defaults.includes(name),
      }));
  }

  /**
   * The role and overrides for a new user, after checking that the actor may give them. Only a
   * sub-admin gets chosen permissions; everyone else gets those of the role.
   */
  async getNewUserAccess(
    actorId: string,
    roleCode: string,
    permissionNames?: string[],
  ): Promise<{ role: AssignableRole; overrides: PermissionOverride[] }> {
    const isSubAdmin = roleCode === SUB_ADMIN_ROLE_CODE;
    const required = isSubAdmin ? CREATE_ADMINS_PERMISSION : 'users:assign-role';
    if (!(await this.hasPermission(actorId, required))) {
      throw new ForbiddenException(ERROR_MESSAGES.RBAC.INSUFFICIENT_PERMISSIONS);
    }
    if (isSubAdmin && permissionNames) {
      return this.getNewSubAdminAccess(actorId, permissionNames);
    }
    if (isSubAdmin || permissionNames) {
      throw new BadRequestException(ERROR_MESSAGES.USERS.PERMISSIONS_ONLY_FOR_SUB_ADMIN);
    }
    const found = await this.rbacRepository.findRoleByCode(roleCode);
    if (!found) {
      throw new NotFoundException(ERROR_MESSAGES.RBAC.ROLE_NOT_FOUND);
    }
    const [role] = await this.getAssignableRoles(actorId, [found.id]);
    return { role, overrides: [] };
  }

  /** The role and overrides that give a new sub-admin exactly the requested permissions. */
  private async getNewSubAdminAccess(
    actorId: string,
    permissionNames: string[],
  ): Promise<{ role: AssignableRole; overrides: PermissionOverride[] }> {
    const role = await this.rbacRepository.findRoleByCode(SUB_ADMIN_ROLE_CODE);
    if (!role?.isActive || role.isSuperAdmin) {
      throw new ConflictException(ERROR_MESSAGES.RBAC.SUB_ADMIN_ROLE_UNAVAILABLE);
    }
    const overrides = await this.getPermissionOverrides(actorId, [role.id], permissionNames);
    return {
      role: { id: role.id, code: role.code, isSuperAdmin: role.isSuperAdmin },
      overrides,
    };
  }

  /** Turns a complete list of permissions into the differences from what the roles give. */
  async getPermissionOverrides(
    actorId: string,
    roleIds: string[],
    permissionNames: string[],
  ): Promise<PermissionOverride[]> {
    const [assignable, registered, roles] = await Promise.all([
      this.listAssignablePermissions(actorId),
      this.rbacRepository.listPermissions(),
      this.rbacRepository.findRolesByIds(roleIds),
    ]);
    const assignableNames = assignable.map(({ name }) => name);
    if (!permissionNames.every((name) => assignableNames.includes(name))) {
      throw new ForbiddenException(ERROR_MESSAGES.RBAC.PERMISSIONS_NOT_ASSIGNABLE);
    }
    const fromRoles = new Set(
      roles
        .filter(({ isActive }) => isActive)
        .flatMap(({ permissions }) => permissions.map(({ permission }) => permission.name)),
    );
    return registered.flatMap(({ id, name }) => {
      const isRequested = permissionNames.includes(name);
      if (isRequested === fromRoles.has(name)) {
        return [];
      }
      return [{ id, name, effect: isRequested ? PermissionEffect.GRANT : PermissionEffect.DENY }];
    });
  }

  /** Loads the roles and checks that the actor may assign every one of them. */
  async getAssignableRoles(actorId: string, roleIds: string[]): Promise<AssignableRole[]> {
    const roles = await this.rbacRepository.findRolesByIds(roleIds);
    if (roles.length !== new Set(roleIds).size) {
      throw new NotFoundException(ERROR_MESSAGES.RBAC.ROLES_NOT_FOUND);
    }
    const actorIsSuperAdmin = await this.isSuperAdmin(actorId);
    for (const role of roles) {
      // There is one super-admin, created by the seed.
      if (role.isSuperAdmin) {
        throw new ForbiddenException(ERROR_MESSAGES.RBAC.SUPER_ADMIN_NOT_ASSIGNABLE);
      }
      if (!role.isActive) {
        throw new ForbiddenException(ERROR_MESSAGES.RBAC.ROLE_INACTIVE(role.code));
      }
      const permissionNames = role.permissions.map(({ permission }) => permission.name);
      this.assertNotFullAccess(permissionNames);
      if (!actorIsSuperAdmin && permissionNames.some(isAdminPermission)) {
        throw new ForbiddenException(ERROR_MESSAGES.RBAC.ADMIN_ROLE_NOT_ASSIGNABLE);
      }
      if (!(await this.hasAllPermissions(actorId, permissionNames))) {
        throw new ForbiddenException(ERROR_MESSAGES.RBAC.ROLE_NOT_DELEGABLE(role.code));
      }
    }
    return roles.map(({ id, code, isSuperAdmin }) => ({ id, code, isSuperAdmin }));
  }

  /**
   * Call this with permissions about to be granted. `*` would make a second super-admin, so not
   * even a super-admin may give it. Removing it stays possible.
   */
  assertNotFullAccess(grantedNames: string[]): void {
    if (grantedNames.includes('*')) {
      throw new ForbiddenException(ERROR_MESSAGES.RBAC.FULL_ACCESS_NOT_GRANTABLE);
    }
  }

  async assertCanDelegatePermissions(actorId: string, permissionNames: string[]): Promise<void> {
    // Otherwise a sub-admin could turn a delivery user into another admin.
    if (permissionNames.some(isAdminPermission) && !(await this.isSuperAdmin(actorId))) {
      throw new ForbiddenException(ERROR_MESSAGES.RBAC.ADMIN_PERMISSIONS_NOT_DELEGABLE);
    }
    if (!(await this.hasAllPermissions(actorId, permissionNames))) {
      throw new ForbiddenException(ERROR_MESSAGES.RBAC.PERMISSIONS_NOT_DELEGABLE);
    }
  }

  /** Only super-admins manage admins. Others also need every permission the target holds. */
  async assertCanManageUser(actorId: string, targetId: string): Promise<void> {
    if (actorId === targetId || (await this.isSuperAdmin(actorId))) {
      return;
    }
    const target = await this.rbacRepository.findUserAccess(targetId);
    if (!target) {
      throw new NotFoundException(ERROR_MESSAGES.USERS.NOT_FOUND);
    }
    const targetPermissions = [
      ...new Set([
        ...target.roles.flatMap(({ role }) =>
          role.permissions.map(({ permission }) => permission.name),
        ),
        ...target.permissionOverrides.map(({ permission }) => permission.name),
      ]),
    ];
    if (
      target.roles.some(({ role }) => role.isSuperAdmin) ||
      targetPermissions.some(isAdminPermission)
    ) {
      throw new ForbiddenException(ERROR_MESSAGES.RBAC.TARGET_IS_ADMIN);
    }
    if (!(await this.hasAllPermissions(actorId, targetPermissions))) {
      throw new ForbiddenException(ERROR_MESSAGES.RBAC.TARGET_HAS_GREATER_ACCESS);
    }
  }

  async assertCanChangeAccess(actorId: string, targetId: string): Promise<void> {
    if (actorId === targetId && !(await this.isSuperAdmin(actorId))) {
      throw new ForbiddenException(ERROR_MESSAGES.RBAC.OWN_ACCESS_CHANGE);
    }
    await this.assertCanManageUser(actorId, targetId);
  }

  private async isSuperAdmin(userId: string): Promise<boolean> {
    return Boolean(await this.rbacRepository.findSuperAdminRole(userId));
  }
}
