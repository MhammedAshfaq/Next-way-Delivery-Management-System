import { Injectable } from '@nestjs/common';
import { PermissionEffect, Prisma, UserStatus } from '@prisma/client';
import { AuditContext, AuditRepository } from '../audit/audit.repository';
import { PrismaService } from '../prisma/prisma.service';
import { withUniqueConstraintTranslation } from '../repository-errors';

export const userProfileSelect = {
  id: true,
  employeeCode: true,
  username: true,
  mobileNumber: true,
  firstName: true,
  lastName: true,
  email: true,
  address: true,
  status: true,
  theme: true,
  failedLoginAttempts: true,
  lockedUntil: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  roles: {
    select: {
      role: {
        select: {
          id: true,
          code: true,
          name: true,
          isSuperAdmin: true,
        },
      },
    },
  },
  permissionOverrides: {
    select: {
      effect: true,
      permission: { select: { name: true } },
    },
  },
} satisfies Prisma.UserSelect;

export type UserProfile = Prisma.UserGetPayload<{ select: typeof userProfileSelect }>;

const permissionTargetArgs = {
  include: {
    roles: { include: { role: { select: { isSuperAdmin: true } } } },
    permissionOverrides: { select: { permission: { select: { name: true } } } },
  },
} satisfies Prisma.UserFindFirstArgs;

type PermissionTarget = Prisma.UserGetPayload<typeof permissionTargetArgs>;

@Injectable()
export class UsersRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditRepository,
  ) {}

  async create(input: {
    username: string;
    mobileNumber: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    email?: string;
    address: string;
    roles: { id: string; code: string; isSuperAdmin: boolean }[];
    actorId: string;
    context: AuditContext;
  }): Promise<UserProfile> {
    return withUniqueConstraintTranslation(() =>
      this.prisma.$transaction(async (transaction) => {
        if (input.roles.some((role) => role.isSuperAdmin)) {
          await this.lockSuperAdminMembership(transaction);
        }
        const user = await transaction.user.create({
          data: {
            username: input.username,
            mobileNumber: input.mobileNumber,
            passwordHash: input.passwordHash,
            firstName: input.firstName,
            lastName: input.lastName,
            email: input.email,
            address: input.address,
            roles: {
              create: input.roles.map((role) => ({
                roleId: role.id,
                assignedById: input.actorId,
              })),
            },
          },
          select: userProfileSelect,
        });
        await this.audit.record(
          'users.created',
          {
            actorUserId: input.actorId,
            targetUserId: user.id,
            ...input.context,
            metadata: { roleCodes: input.roles.map(({ code }) => code) },
          },
          transaction,
        );
        return user;
      }),
    );
  }

  async list(input: {
    page: number;
    limit: number;
    status?: UserStatus;
  }): Promise<{ data: UserProfile[]; total: number }> {
    const where = { deletedAt: null, ...(input.status ? { status: input.status } : {}) };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (input.page - 1) * input.limit,
        take: input.limit,
        select: userProfileSelect,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { data, total };
  }

  findProfile(id: string): Promise<UserProfile | null> {
    return this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: userProfileSelect,
    });
  }

  findPermissionTarget(id: string): Promise<PermissionTarget | null> {
    return this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      ...permissionTargetArgs,
    });
  }

  findPermissions(names: string[]): Promise<{ id: string; name: string }[]> {
    return this.prisma.permission.findMany({
      where: { name: { in: names } },
      select: { id: true, name: true },
    });
  }

  async findProfileEmail(id: string): Promise<{ id: string; email: string | null } | null> {
    return this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, email: true },
    });
  }

  async updateProfile(input: {
    id: string;
    data: {
      firstName?: string;
      lastName?: string;
      mobileNumber?: string;
      email?: string | null;
      address?: string;
      theme?: 'LIGHT' | 'DARK';
      clearResetToken: boolean;
    };
    emailChanged: boolean;
    actorId: string;
    fields: string[];
    context: AuditContext;
  }): Promise<UserProfile> {
    return withUniqueConstraintTranslation(() =>
      this.prisma.$transaction(async (transaction) => {
        const updated = await transaction.user.update({
          where: { id: input.id },
          data: {
            firstName: input.data.firstName,
            lastName: input.data.lastName,
            mobileNumber: input.data.mobileNumber,
            email: input.data.email,
            address: input.data.address,
            theme: input.data.theme,
            ...(input.data.clearResetToken
              ? { passwordResetTokenHash: null, passwordResetExpiresAt: null }
              : {}),
          },
          select: userProfileSelect,
        });
        if (input.emailChanged) {
          await transaction.refreshToken.updateMany({
            where: { userId: input.id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
        await this.audit.record(
          'users.updated',
          {
            actorUserId: input.actorId,
            targetUserId: input.id,
            ...input.context,
            metadata: { fields: input.fields },
          },
          transaction,
        );
        return updated;
      }),
    );
  }

  async updateStatus(input: {
    id: string;
    status: UserStatus;
    actorId: string;
    context: AuditContext;
  }): Promise<
    | { status: 'updated'; user: UserProfile }
    | { status: 'not_found' }
    | { status: 'last_active_super_admin' }
  > {
    return this.prisma.$transaction(async (transaction) => {
      const user = await transaction.user.findFirst({
        where: { id: input.id, deletedAt: null },
        include: { roles: { include: { role: { select: { isSuperAdmin: true } } } } },
      });
      if (!user) {
        return { status: 'not_found' as const };
      }
      if (
        user.status === UserStatus.ACTIVE &&
        input.status !== UserStatus.ACTIVE &&
        user.roles.some(({ role }) => role.isSuperAdmin)
      ) {
        await this.lockSuperAdminMembership(transaction);
        const count = await transaction.user.count({
          where: {
            status: UserStatus.ACTIVE,
            deletedAt: null,
            roles: { some: { role: { isSuperAdmin: true, isActive: true } } },
          },
        });
        if (count <= 1) {
          return { status: 'last_active_super_admin' as const };
        }
      }

      const updated = await transaction.user.update({
        where: { id: input.id },
        data: {
          status: input.status,
          ...(input.status === UserStatus.ACTIVE
            ? { failedLoginAttempts: 0, lockedUntil: null }
            : {}),
        },
        select: userProfileSelect,
      });
      if (input.status !== UserStatus.ACTIVE) {
        await transaction.refreshToken.updateMany({
          where: { userId: input.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      await this.audit.record(
        'users.status_changed',
        {
          actorUserId: input.actorId,
          targetUserId: input.id,
          ...input.context,
          metadata: { status: input.status },
        },
        transaction,
      );
      return { status: 'updated' as const, user: updated };
    });
  }

  async replaceRoles(input: {
    id: string;
    roles: { id: string; code: string; isSuperAdmin: boolean }[];
    actorId: string;
    context: AuditContext;
  }): Promise<
    | { status: 'updated'; user: UserProfile }
    | { status: 'not_found' }
    | { status: 'last_active_super_admin' }
  > {
    return this.prisma.$transaction(async (transaction) => {
      await this.lockSuperAdminMembership(transaction);
      const user = await transaction.user.findFirst({
        where: { id: input.id, deletedAt: null },
        include: { roles: { include: { role: { select: { isSuperAdmin: true } } } } },
      });
      if (!user) {
        return { status: 'not_found' as const };
      }

      const currentlySuperAdmin = user.roles.some(({ role }) => role.isSuperAdmin);
      const remainsSuperAdmin = input.roles.some(({ isSuperAdmin }) => isSuperAdmin);
      if (user.status === UserStatus.ACTIVE && currentlySuperAdmin && !remainsSuperAdmin) {
        const count = await transaction.user.count({
          where: {
            status: UserStatus.ACTIVE,
            deletedAt: null,
            roles: { some: { role: { isSuperAdmin: true, isActive: true } } },
          },
        });
        if (count <= 1) {
          return { status: 'last_active_super_admin' as const };
        }
      }

      await transaction.userRole.deleteMany({ where: { userId: input.id } });
      if (input.roles.length > 0) {
        await transaction.userRole.createMany({
          data: input.roles.map((role) => ({
            userId: input.id,
            roleId: role.id,
            assignedById: input.actorId,
          })),
        });
      }
      await transaction.refreshToken.updateMany({
        where: { userId: input.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      const updated = await transaction.user.findUniqueOrThrow({
        where: { id: input.id },
        select: userProfileSelect,
      });
      await this.audit.record(
        'rbac.user.roles_changed',
        {
          actorUserId: input.actorId,
          targetUserId: input.id,
          ...input.context,
          metadata: { roleCodes: input.roles.map(({ code }) => code) },
        },
        transaction,
      );
      return { status: 'updated' as const, user: updated };
    });
  }

  async replacePermissions(input: {
    id: string;
    permissions: { id: string; effect: PermissionEffect; name: string }[];
    actorId: string;
    context: AuditContext;
  }): Promise<UserProfile> {
    return this.prisma.$transaction(async (transaction) => {
      await transaction.userPermission.deleteMany({ where: { userId: input.id } });
      if (input.permissions.length > 0) {
        await transaction.userPermission.createMany({
          data: input.permissions.map(({ id: permissionId, effect }) => ({
            userId: input.id,
            permissionId,
            effect,
            assignedById: input.actorId,
          })),
        });
      }
      await transaction.refreshToken.updateMany({
        where: { userId: input.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      const updated = await transaction.user.findUniqueOrThrow({
        where: { id: input.id },
        select: userProfileSelect,
      });
      await this.audit.record(
        'rbac.user.permissions_changed',
        {
          actorUserId: input.actorId,
          targetUserId: input.id,
          ...input.context,
          metadata: {
            permissions: input.permissions.map(({ name, effect }) => ({
              permissionName: name,
              effect,
            })),
          },
        },
        transaction,
      );
      return updated;
    });
  }

  private async lockSuperAdminMembership(
    transaction: Prisma.TransactionClient,
  ): Promise<void> {
    // Cast because Prisma cannot deserialize the function's void result.
    await transaction.$queryRaw`SELECT pg_advisory_xact_lock(710024, 1)::text`;
  }
}
