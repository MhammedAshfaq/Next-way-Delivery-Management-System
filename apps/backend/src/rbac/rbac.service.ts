import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PermissionEffect } from '@prisma/client';
import { RbacRepository } from '../db/rbac/rbac.repository';
import { UniqueConstraintViolation } from '../db/repository-errors';

@Injectable()
export class RbacService {
  constructor(private readonly repository: RbacRepository) {}

  async hasPermission(userId: string, permissionName: string): Promise<boolean> {
    const permissionNames =
      permissionName === '*' ? ['*'] : [permissionName, '*'];
    const overrides = await this.repository.findUserOverrides(
      userId,
      permissionNames,
    );

    if (overrides.some(({ effect }) => effect === PermissionEffect.DENY)) {
      return false;
    }
    if (overrides.some(({ effect }) => effect === PermissionEffect.GRANT)) {
      return true;
    }

    return Boolean(
      await this.repository.findRoleGrant(userId, permissionNames),
    );
  }

  async hasAllPermissions(
    userId: string,
    permissionNames: string[],
  ): Promise<boolean> {
    for (const permissionName of permissionNames) {
      if (!(await this.hasPermission(userId, permissionName))) {
        return false;
      }
    }
    return true;
  }

  async hasAnyRole(userId: string, roleCodes: string[]): Promise<boolean> {
    return Boolean(await this.repository.findUserRole(userId, roleCodes));
  }

  async isSuperAdmin(userId: string): Promise<boolean> {
    return Boolean(await this.repository.findSuperAdminRole(userId));
  }

  async canDelegateRole(actorId: string, roleId: string): Promise<boolean> {
    const role = await this.repository.findRoleForDelegation(roleId);
    if (!role?.isActive) {
      return false;
    }
    if (role.isSuperAdmin && !(await this.isSuperAdmin(actorId))) {
      return false;
    }
    return this.hasAllPermissions(
      actorId,
      role.permissions.map(({ permission }) => permission.name),
    );
  }

  async assertCanDelegatePermissions(
    actorId: string,
    permissionNames: string[],
  ): Promise<void> {
    const allowed = await this.hasAllPermissions(actorId, permissionNames);
    if (!allowed) {
      throw new ForbiddenException(
        'You cannot delegate permissions you do not hold',
      );
    }
  }

  /** Prevents taking over or disabling an account more privileged than the actor's. */
  async assertCanManageUser(actorId: string, targetId: string): Promise<void> {
    if (actorId === targetId || (await this.isSuperAdmin(actorId))) {
      return;
    }
    const target = await this.repository.findUserAccess(targetId);
    if (!target) {
      throw new NotFoundException('User not found');
    }
    const targetPermissions = new Set([
      ...target.roles.flatMap(({ role }) =>
        role.permissions.map(({ permission }) => permission.name),
      ),
      ...target.permissionOverrides.map(({ permission }) => permission.name),
    ]);
    if (
      target.roles.some(({ role }) => role.isSuperAdmin) ||
      !(await this.hasAllPermissions(actorId, [...targetPermissions]))
    ) {
      throw new ForbiddenException('You cannot manage a user with greater access than yours');
    }
  }

  async assertCanChangeAccess(actorId: string, targetId: string): Promise<void> {
    if (actorId === targetId && !(await this.isSuperAdmin(actorId))) {
      throw new ForbiddenException('You cannot change your own roles or permissions');
    }
    await this.assertCanManageUser(actorId, targetId);
  }

  findRolesByIds(roleIds: string[]) {
    return this.repository.findRolesByIds(roleIds);
  }

  async listRoles(): Promise<unknown[]> {
    return this.repository.listRoles();
  }

  async listPermissions(): Promise<unknown[]> {
    return this.repository.listPermissions();
  }

  async createRole(
    actorId: string,
    input: {
      code: string;
      name: string;
      description?: string;
    },
    ipAddress?: string,
    userAgent?: string,
  ): Promise<unknown> {
    try {
      return await this.repository.createRole(input, actorId, {
        ipAddress,
        userAgent,
      });
    } catch (error) {
      this.rethrowUniqueConstraint(error);
    }
  }

  async updateRole(
    actorId: string,
    roleId: string,
    input: {
      name?: string;
      description?: string | null;
      isActive?: boolean;
    },
    ipAddress?: string,
    userAgent?: string,
  ): Promise<unknown> {
    if (Object.keys(input).length === 0) {
      throw new BadRequestException('At least one role field is required');
    }
    const result = await this.repository.updateRole(
      roleId,
      actorId,
      input,
      { ipAddress, userAgent },
    );
    if (result.status === 'not_found') {
      throw new NotFoundException('Role not found');
    }
    if (result.status === 'protected_role') {
      throw new ForbiddenException(
        'The protected super-admin role must remain active',
      );
    }
    const role = result.role;
    return {
      id: role.id,
      code: role.code,
      name: role.name,
      description: role.description,
      isActive: role.isActive,
    };
  }

  async replaceRolePermissions(
    actorId: string,
    roleId: string,
    permissionNames: string[],
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.assertCanDelegatePermissions(actorId, permissionNames);
    const result = await this.repository.replaceRolePermissions(
      roleId,
      actorId,
      permissionNames,
      { ipAddress, userAgent },
    );
    if (result === 'not_found') {
      throw new NotFoundException('Role not found');
    }
    if (result === 'protected_role') {
      throw new ForbiddenException(
        'The protected super-admin role cannot be modified',
      );
    }
  }

  private rethrowUniqueConstraint(error: unknown): never {
    if (error instanceof UniqueConstraintViolation) {
      throw new ConflictException(
        'A role with the supplied code already exists',
      );
    }
    throw error;
  }
}
