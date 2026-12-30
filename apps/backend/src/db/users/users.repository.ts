import { Injectable } from '@nestjs/common';
import { PermissionEffect, Prisma, Theme, UserStatus } from '@prisma/client';
import { ADMIN_PERMISSION_PREFIXES } from '../../modules/rbac/rbac.constants';
import { AuditContext } from '../../types/audit/audit.types';
import { AssignableRole, PermissionOverride } from '../../types/rbac/rbac.types';
import { AuditRepository } from '../audit/audit.repository';
import { PrismaService } from '../prisma/prisma.service';
import { withUniqueConstraintTranslation } from '../repository-errors';
import { containsEachWord } from '../search-filter';

export const userProfileSelect = {
  id: true,
  employeeCode: true,
  username: true,
  mobileCountryCode: true,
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

const lockedUserArgs = {
  select: {
    status: true,
    email: true,
    roles: { select: { role: { select: { isSuperAdmin: true } } } },
  },
} satisfies Prisma.UserFindFirstArgs;

type LockedUser = Prisma.UserGetPayload<typeof lockedUserArgs>;

const adminPermissionFilter: Prisma.PermissionWhereInput = {
  OR: [{ name: '*' }, ...ADMIN_PERMISSION_PREFIXES.map((prefix) => ({ name: { startsWith: prefix } }))],
};

/** The same definition of an admin as RbacService.assertCanManageUser. */
const isAdminFilter: Prisma.UserWhereInput = {
  deletedAt: null,
  OR: [
    {
      roles: {
        some: {
          role: {
            isActive: true,
            OR: [
              { isSuperAdmin: true },
              { permissions: { some: { permission: adminPermissionFilter } } },
            ],
          },
        },
      },
    },
    {
      permissionOverrides: {
        some: { effect: PermissionEffect.GRANT, permission: adminPermissionFilter },
      },
    },
  ],
};

/** Every word must appear in one of the fields, so "sara khan" finds a first and last name. */
function searchFilters(search?: string): Prisma.UserWhereInput[] {
  return containsEachWord(search).map((matches) => ({
    OR: [
      { employeeCode: matches },
      { firstName: matches },
      { lastName: matches },
      { username: matches },
      { email: matches },
    ],
  }));
}

@Injectable()
export class UsersRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditRepository,
  ) {}

  async create(input: {
    username: string;
    mobileCountryCode: string;
    mobileNumber: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    email?: string;
    address: string;
    roles: AssignableRole[];
    permissionOverrides: PermissionOverride[];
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
            mobileCountryCode: input.mobileCountryCode,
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
            permissionOverrides: {
              create: input.permissionOverrides.map(({ id: permissionId, effect }) => ({
                permissionId,
                effect,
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
            metadata: {
              roleCodes: input.roles.map(({ code }) => code),
              permissions: input.permissionOverrides.map(({ name, effect }) => ({
                permissionName: name,
                effect,
              })),
            },
          },
          transaction,
        );
        return user;
      }),
    );
  }

  async list(input: {
    page: number;
    pageSize: number;
    status?: UserStatus;
    roleCode?: string;
    search?: string;
    /** Only admins, or only everyone else. Leave it out for both. */
    isAdmin?: boolean;
    excludedId?: string;
  }): Promise<{ data: UserProfile[]; total: number }> {
    const { page, pageSize } = input;
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      status: input.status,
      id: { not: input.excludedId },
      ...(input.roleCode ? { roles: { some: { role: { code: input.roleCode } } } } : {}),
      AND: [...searchFilters(input.search), ...(input.isAdmin === true ? [isAdminFilter] : [])],
      NOT: input.isAdmin === false ? isAdminFilter : undefined,
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        // The id keeps pages stable when two users were created at the same moment.
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: userProfileSelect,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { data, total };
  }

  findAdmin(id: string): Promise<UserProfile | null> {
    return this.prisma.user.findFirst({
      where: { ...isAdminFilter, id },
      select: userProfileSelect,
    });
  }

  findProfile(id: string): Promise<UserProfile | null> {
    return this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: userProfileSelect,
    });
  }

  /** Saves profile fields and status together. Fields left undefined are unchanged. */
  async update(input: {
    id: string;
    data: {
      firstName?: string;
      lastName?: string;
      mobileCountryCode?: string;
      mobileNumber?: string;
      email?: string | null;
      address?: string;
      theme?: Theme;
      status?: UserStatus;
    };
    actorId: string;
    fields: string[];
    context: AuditContext;
  }): Promise<
    | { status: 'updated'; user: UserProfile }
    | { status: 'not_found' }
    | { status: 'last_active_super_admin' }
  > {
    const { email, status } = input.data;
    const deactivates = status !== undefined && status !== UserStatus.ACTIVE;
    return withUniqueConstraintTranslation(() =>
      this.prisma.$transaction(async (transaction) => {
        if (deactivates) {
          await this.lockSuperAdminMembership(transaction);
        }
        const user = await this.lockUser(transaction, input.id);
        if (!user) {
          return { status: 'not_found' as const };
        }
        if (deactivates && (await this.isLastActiveSuperAdmin(transaction, user))) {
          return { status: 'last_active_super_admin' as const };
        }

        const emailChanged = email !== undefined && email !== user.email;
        const updated = await transaction.user.update({
          where: { id: input.id },
          data: {
            firstName: input.data.firstName,
            lastName: input.data.lastName,
            mobileCountryCode: input.data.mobileCountryCode,
            mobileNumber: input.data.mobileNumber,
            email,
            address: input.data.address,
            theme: input.data.theme,
            status,
            ...(emailChanged
              ? { passwordResetTokenHash: null, passwordResetExpiresAt: null }
              : {}),
            ...(status === UserStatus.ACTIVE
              ? { failedLoginAttempts: 0, lockedUntil: null }
              : {}),
          },
          select: userProfileSelect,
        });
        if (emailChanged || deactivates) {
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
        if (status !== undefined && status !== user.status) {
          await this.audit.record(
            'users.status_changed',
            {
              actorUserId: input.actorId,
              targetUserId: input.id,
              ...input.context,
              metadata: { status },
            },
            transaction,
          );
        }
        return { status: 'updated' as const, user: updated };
      }),
    );
  }

  /** Keeps the row, so the username, mobile number and email stay reserved. */
  async softDelete(input: {
    id: string;
    actorId: string;
    context: AuditContext;
  }): Promise<'deleted' | 'not_found' | 'last_active_super_admin'> {
    return this.prisma.$transaction(async (transaction) => {
      await this.lockSuperAdminMembership(transaction);
      const user = await this.lockUser(transaction, input.id);
      if (!user) {
        return 'not_found' as const;
      }
      if (await this.isLastActiveSuperAdmin(transaction, user)) {
        return 'last_active_super_admin' as const;
      }

      const deletedAt = new Date();
      await transaction.user.update({
        where: { id: input.id },
        data: { deletedAt, passwordResetTokenHash: null, passwordResetExpiresAt: null },
      });
      await transaction.refreshToken.updateMany({
        where: { userId: input.id, revokedAt: null },
        data: { revokedAt: deletedAt },
      });
      await this.audit.record(
        'users.deleted',
        { actorUserId: input.actorId, targetUserId: input.id, ...input.context },
        transaction,
      );
      return 'deleted' as const;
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
      const user = await this.lockUser(transaction, input.id);
      if (!user) {
        return { status: 'not_found' as const };
      }
      const remainsSuperAdmin = input.roles.some(({ isSuperAdmin }) => isSuperAdmin);
      if (!remainsSuperAdmin && (await this.isLastActiveSuperAdmin(transaction, user))) {
        return { status: 'last_active_super_admin' as const };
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

  private async lockUser(
    transaction: Prisma.TransactionClient,
    id: string,
  ): Promise<LockedUser | null> {
    await transaction.$queryRaw`SELECT id FROM users WHERE id = ${id}::uuid FOR UPDATE`;
    return transaction.user.findFirst({ where: { id, deletedAt: null }, ...lockedUserArgs });
  }

  /** Call lockSuperAdminMembership first, before lockUser, so the count cannot change. */
  private async isLastActiveSuperAdmin(
    transaction: Prisma.TransactionClient,
    user: LockedUser,
  ): Promise<boolean> {
    if (
      user.status !== UserStatus.ACTIVE ||
      !user.roles.some(({ role }) => role.isSuperAdmin)
    ) {
      return false;
    }
    const count = await transaction.user.count({
      where: {
        status: UserStatus.ACTIVE,
        deletedAt: null,
        roles: { some: { role: { isSuperAdmin: true, isActive: true } } },
      },
    });
    return count <= 1;
  }

  private async lockSuperAdminMembership(
    transaction: Prisma.TransactionClient,
  ): Promise<void> {
    // Cast because Prisma cannot deserialize the function's void result.
    await transaction.$queryRaw`SELECT pg_advisory_xact_lock(710024, 1)::text`;
  }
}
