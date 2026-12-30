import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PermissionEffect } from '@prisma/client';
import { ERROR_MESSAGES } from '../../common/constants/messages.constants';
import { RbacRepository } from '../../db/rbac/rbac.repository';
import { AssignableRole } from '../../types/rbac/rbac.types';
import { isAdminPermission } from './rbac.constants';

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

  /** Loads the roles and checks that the actor may assign every one of them. */
  async getAssignableRoles(actorId: string, roleIds: string[]): Promise<AssignableRole[]> {
    const roles = await this.rbacRepository.findRolesByIds(roleIds);
    if (roles.length !== new Set(roleIds).size) {
      throw new NotFoundException(ERROR_MESSAGES.RBAC.ROLES_NOT_FOUND);
    }
    const actorIsSuperAdmin = await this.isSuperAdmin(actorId);
    for (const role of roles) {
      if (!role.isActive) {
        throw new ForbiddenException(ERROR_MESSAGES.RBAC.ROLE_INACTIVE(role.code));
      }
      const permissionNames = role.permissions.map(({ permission }) => permission.name);
      if (!actorIsSuperAdmin && (role.isSuperAdmin || permissionNames.some(isAdminPermission))) {
        throw new ForbiddenException(ERROR_MESSAGES.RBAC.ADMIN_ROLE_NOT_ASSIGNABLE);
      }
      if (!(await this.hasAllPermissions(actorId, permissionNames))) {
        throw new ForbiddenException(ERROR_MESSAGES.RBAC.ROLE_NOT_DELEGABLE(role.code));
      }
    }
    return roles.map(({ id, code, isSuperAdmin }) => ({ id, code, isSuperAdmin }));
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
