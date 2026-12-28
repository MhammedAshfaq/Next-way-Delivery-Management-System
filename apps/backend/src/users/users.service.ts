import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PermissionEffect, UserStatus } from '@prisma/client';
import { PasswordHasher } from '../auth/password-hasher.service';
import { UniqueConstraintViolation } from '../db/repository-errors';
import { UsersRepository, UserProfile } from '../db/users/users.repository';
import { RbacService } from '../rbac/rbac.service';
import {
  CreateUserDto,
  ListUsersDto,
  ReplaceUserPermissionsDto,
  ReplaceUserRolesDto,
  UpdateUserDto,
} from './users.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly repository: UsersRepository,
    private readonly rbac: RbacService,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async create(
    actorId: string,
    input: CreateUserDto,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<UserProfile> {
    this.validatePassword(input.password);
    const roles = await this.getDelegableRoles(actorId, input.roleIds);
    const passwordHash = await this.passwordHasher.hash(input.password);
    try {
      return await this.repository.create({
        username: input.username.trim().toLowerCase(),
        mobileNumber: normalizeMobile(input.mobileNumber),
        passwordHash,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        email: input.email?.trim().toLowerCase(),
        address: input.address.trim(),
        roles,
        actorId,
        context: { ipAddress, userAgent },
      });
    } catch (error) {
      this.rethrowUniqueConstraint(error);
    }
  }

  async list(query: ListUsersDto): Promise<{
    data: UserProfile[];
    page: number;
    limit: number;
    total: number;
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const result = await this.repository.list({
      page,
      limit,
      status: query.status,
    });
    return { ...result, page, limit };
  }

  async getById(id: string): Promise<UserProfile> {
    const user = await this.repository.findProfile(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async update(
    actorId: string,
    id: string,
    input: UpdateUserDto,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<UserProfile> {
    if (Object.keys(input).length === 0) {
      throw new BadRequestException('At least one profile field is required');
    }
    await this.rbac.assertCanManageUser(actorId, id);
    const existing = await this.repository.findProfileEmail(id);
    if (!existing) {
      throw new NotFoundException('User not found');
    }
    try {
      const nextEmail =
        input.email === undefined
          ? undefined
          : input.email?.trim().toLowerCase() ?? null;
      const emailChanged = nextEmail !== undefined && nextEmail !== existing.email;
      return await this.repository.updateProfile({
        id,
        data: {
          firstName: input.firstName?.trim(),
          lastName: input.lastName?.trim(),
          mobileNumber: input.mobileNumber
            ? normalizeMobile(input.mobileNumber)
            : undefined,
          email: nextEmail,
          address: input.address?.trim(),
          theme: input.theme,
          clearResetToken: emailChanged,
        },
        emailChanged,
        actorId,
        fields: Object.keys(input),
        context: { ipAddress, userAgent },
      });
    } catch (error) {
      this.rethrowUniqueConstraint(error);
    }
  }

  async updateStatus(
    actorId: string,
    id: string,
    status: UserStatus,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<UserProfile> {
    await this.rbac.assertCanManageUser(actorId, id);
    const result = await this.repository.updateStatus({
      id,
      status,
      actorId,
      context: { ipAddress, userAgent },
    });
    if (result.status === 'not_found') {
      throw new NotFoundException('User not found');
    }
    if (result.status === 'last_active_super_admin') {
      throw new ConflictException(
        'The last active super-admin cannot be deactivated',
      );
    }
    return result.user;
  }

  async replaceRoles(
    actorId: string,
    id: string,
    input: ReplaceUserRolesDto,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<UserProfile> {
    await this.rbac.assertCanChangeAccess(actorId, id);
    const roles = await this.getDelegableRoles(actorId, input.roleIds);
    const result = await this.repository.replaceRoles({
      id,
      roles,
      actorId,
      context: { ipAddress, userAgent },
    });
    if (result.status === 'not_found') {
      throw new NotFoundException('User not found');
    }
    if (result.status === 'last_active_super_admin') {
      throw new ConflictException(
        'The last active super-admin role cannot be removed',
      );
    }
    return result.user;
  }

  async replacePermissions(
    actorId: string,
    id: string,
    input: ReplaceUserPermissionsDto,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<UserProfile> {
    const target = await this.repository.findPermissionTarget(id);
    if (!target) {
      throw new NotFoundException('User not found');
    }
    await this.rbac.assertCanChangeAccess(actorId, id);

    const permissionNames = input.permissions.map(
      ({ permissionName }) => permissionName,
    );
    if (
      target.roles.some(({ role }) => role.isSuperAdmin) &&
      input.permissions.some(({ effect }) => effect === PermissionEffect.DENY)
    ) {
      throw new ForbiddenException(
        'Explicit DENY overrides cannot be assigned to super-admin users',
      );
    }
    // Replacing also removes existing overrides, so those need the same authority.
    await this.rbac.assertCanDelegatePermissions(actorId, [
      ...new Set([
        ...permissionNames,
        ...target.permissionOverrides.map(({ permission }) => permission.name),
      ]),
    ]);
    const permissions = await this.repository.findPermissions(permissionNames);
    if (permissions.length !== new Set(permissionNames).size) {
      throw new NotFoundException('One or more permissions are not registered');
    }

    const permissionByName = new Map(
      permissions.map((permission) => [permission.name, permission]),
    );
    const permissionAssignments = input.permissions.map(
      ({ permissionName, effect }) => {
        const permission = permissionByName.get(permissionName);
        if (!permission) {
          throw new NotFoundException('One or more permissions are not registered');
        }
        return { id: permission.id, effect, name: permissionName };
      },
    );
    return this.repository.replacePermissions({
      id,
      permissions: permissionAssignments,
      actorId,
      context: { ipAddress, userAgent },
    });
  }

  private async getDelegableRoles(
    actorId: string,
    roleIds: string[],
  ): Promise<{ id: string; code: string; isSuperAdmin: boolean }[]> {
    const roles = await this.rbac.findRolesByIds(roleIds);
    if (roles.length !== new Set(roleIds).size) {
      throw new NotFoundException('One or more roles were not found');
    }
    for (const role of roles) {
      if (!role.isActive) {
        throw new ForbiddenException(`Role ${role.code} is inactive`);
      }
      if (
        role.isSuperAdmin &&
        !(await this.rbac.isSuperAdmin(actorId))
      ) {
        throw new ForbiddenException(
          'Only a super-admin can assign the super-admin role',
        );
      }
      if (!(await this.rbac.canDelegateRole(actorId, role.id))) {
        throw new ForbiddenException(`You cannot delegate role ${role.code}`);
      }
    }
    return roles.map(({ id, code, isSuperAdmin }) => ({
      id,
      code,
      isSuperAdmin,
    }));
  }

  private validatePassword(password: string): void {
    if (password.length < 12 || password.length > 128) {
      throw new BadRequestException(
        'Password must be between 12 and 128 characters',
      );
    }
  }

  private rethrowUniqueConstraint(error: unknown): never {
    if (error instanceof UniqueConstraintViolation) {
      throw new ConflictException(
        'A user with the supplied unique field already exists',
      );
    }
    throw error;
  }
}

function normalizeMobile(value: string): string {
  return value.replace(/[\s()-]/g, '');
}
