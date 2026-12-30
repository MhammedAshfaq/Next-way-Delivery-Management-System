import {
  Injectable,
} from '@nestjs/common';
import { AuditContext } from '../../types/audit/audit.types';
import { AuditRepository } from '../audit/audit.repository';
import { PrismaService } from '../prisma/prisma.service';
import { withUniqueConstraintTranslation } from '../repository-errors';

@Injectable()
export class RbacRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditRepository,
  ) {}

  findUserOverrides(userId: string, permissionNames: string[]) {
    return this.prisma.userPermission.findMany({
      where: { userId, permission: { name: { in: permissionNames } } },
      select: { effect: true, permission: { select: { name: true } } },
    });
  }

  findRoleGrant(userId: string, permissionNames: string[]) {
    return this.prisma.rolePermission.findFirst({
      where: {
        permission: { name: { in: permissionNames } },
        role: { isActive: true, users: { some: { userId } } },
      },
      select: { roleId: true },
    });
  }

  findRoleForDelegation(roleId: string) {
    return this.prisma.role.findUnique({
      where: { id: roleId },
      select: {
        isActive: true,
        isSuperAdmin: true,
        permissions: { select: { permission: { select: { name: true } } } },
      },
    });
  }

  findUserRole(userId: string, roleCodes: string[]) {
    return this.prisma.userRole.findFirst({
      where: { userId, role: { code: { in: roleCodes }, isActive: true } },
      select: { userId: true },
    });
  }

  findSuperAdminRole(userId: string) {
    return this.prisma.userRole.findFirst({
      where: { userId, role: { isSuperAdmin: true, isActive: true } },
      select: { userId: true },
    });
  }

  findUserAccess(userId: string) {
    return this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        roles: {
          where: { role: { isActive: true } },
          select: {
            role: {
              select: {
                isSuperAdmin: true,
                permissions: { select: { permission: { select: { name: true } } } },
              },
            },
          },
        },
        permissionOverrides: {
          where: { effect: 'GRANT' },
          select: { permission: { select: { name: true } } },
        },
      },
    });
  }

  /** Everything that decides a user's permissions: active roles, and overrides of both kinds. */
  findPermissionSources(userId: string) {
    return this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        roles: {
          where: { role: { isActive: true } },
          select: {
            role: {
              select: { permissions: { select: { permission: { select: { name: true } } } } },
            },
          },
        },
        permissionOverrides: {
          select: { effect: true, permission: { select: { name: true } } },
        },
      },
    });
  }

  findRoleByCode(code: string) {
    return this.prisma.role.findUnique({
      where: { code },
      select: {
        id: true,
        code: true,
        isActive: true,
        isSuperAdmin: true,
        permissions: { select: { permission: { select: { name: true } } } },
      },
    });
  }

  listRoles() {
    return this.prisma.role.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        isActive: true,
        isSuperAdmin: true,
        permissions: { select: { permission: { select: { name: true } } } },
      },
    });
  }

  listPermissions() {
    return this.prisma.permission.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true, description: true },
    });
  }

  findRolesByIds(roleIds: string[]) {
    return this.prisma.role.findMany({
      where: { id: { in: roleIds } },
      include: { permissions: { include: { permission: { select: { name: true } } } } },
    });
  }

  async createRole(
    input: {
      code: string;
      name: string;
      description?: string;
    },
    actorId: string,
    context: AuditContext,
  ) {
    return withUniqueConstraintTranslation(() =>
      this.prisma.$transaction(async (transaction) => {
        const role = await transaction.role.create({
          data: {
            code: input.code,
            name: input.name,
            description: input.description,
          },
          select: {
            id: true,
            code: true,
            name: true,
            description: true,
            isActive: true,
          },
        });
        await this.audit.record(
          'rbac.role.created',
          {
            actorUserId: actorId,
            ...context,
            metadata: { roleCode: role.code },
          },
          transaction,
        );
        return role;
      }),
    );
  }

  async updateRole(
    roleId: string,
    actorId: string,
    input: {
      name?: string;
      description?: string | null;
      isActive?: boolean;
    },
    context: AuditContext,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT id FROM roles WHERE id = ${roleId}::uuid FOR UPDATE`;
      const role = await transaction.role.findUnique({
        where: { id: roleId },
        select: {
          id: true,
          code: true,
          isSuperAdmin: true,
          isActive: true,
        },
      });
      if (!role) {
        return { status: 'not_found' as const };
      }
      if (role.isSuperAdmin && input.isActive === false) {
        return { status: 'protected_role' as const };
      }

      const updated = await transaction.role.update({
        where: { id: roleId },
        data: {
          name: input.name?.trim(),
          description:
            input.description === undefined ? undefined : input.description?.trim() ?? null,
          isActive: input.isActive,
        },
      });
      if (
        (input.isActive !== undefined && input.isActive !== role.isActive)
      ) {
        await transaction.refreshToken.updateMany({
          where: {
            revokedAt: null,
            user: { roles: { some: { roleId } } },
          },
          data: { revokedAt: new Date() },
        });
      }
      await this.audit.record(
        'rbac.role.updated',
        {
          actorUserId: actorId,
          ...context,
          metadata: { roleCode: role.code, fields: Object.keys(input) },
        },
        transaction,
      );
      return { status: 'updated' as const, role: updated };
    });
  }

  async replaceRolePermissions(
    roleId: string,
    actorId: string,
    permissionNames: string[],
    context: AuditContext,
  ): Promise<'updated' | 'not_found' | 'protected_role'> {
    return this.prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT id FROM roles WHERE id = ${roleId}::uuid FOR UPDATE`;
      const role = await transaction.role.findUnique({
        where: { id: roleId },
        select: { id: true, code: true, isSuperAdmin: true },
      });
      if (!role) {
        return 'not_found' as const;
      }
      if (role.isSuperAdmin) {
        return 'protected_role' as const;
      }
      await transaction.permission.createMany({
        data: permissionNames.map((name) => ({ name })),
        skipDuplicates: true,
      });
      const permissions = await transaction.permission.findMany({
        where: { name: { in: permissionNames } },
        select: { id: true },
      });
      await transaction.rolePermission.deleteMany({ where: { roleId } });
      if (permissions.length > 0) {
        await transaction.rolePermission.createMany({
          data: permissions.map(({ id }) => ({ roleId, permissionId: id })),
        });
      }
      await transaction.refreshToken.updateMany({
        where: { revokedAt: null, user: { roles: { some: { roleId } } } },
        data: { revokedAt: new Date() },
      });
      await this.audit.record(
        'rbac.role.permissions_changed',
        {
          actorUserId: actorId,
          ...context,
          metadata: { roleCode: role.code, permissionNames },
        },
        transaction,
      );
      return 'updated' as const;
    });
  }

}
