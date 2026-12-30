import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ERROR_MESSAGES } from '../../../common/constants/messages.constants';
import { UniqueConstraintViolation } from '../../../db/repository-errors';
import { UsersRepository } from '../../../db/users/users.repository';
import {
  createUserTransformer,
  getUserTransformer,
  listAssignablePermissionsTransformer,
  listUsersTransformer,
  replaceUserPermissionsTransformer,
  replaceUserRolesTransformer,
  updateUserTransformer,
} from '../../../transformers/admin/user.transformer';
import { ActorContext, ClientContext } from '../../../types/auth/request-context.types';
import { PasswordHasher } from '../../auth/password-hasher.service';
import { RbacService } from '../../rbac/rbac.service';
import { CreateUserDto } from './dto/request/create-user.dto';
import { ListUsersDto } from './dto/request/list-users.dto';
import { ReplaceUserPermissionsDto } from './dto/request/replace-user-permissions.dto';
import { ReplaceUserRolesDto } from './dto/request/replace-user-roles.dto';
import { UpdateUserDto } from './dto/request/update-user.dto';
import { AssignablePermissionResponseDto } from './dto/response/assignable-permission-response.dto';
import { UserListResponseDto } from './dto/response/user-list-response.dto';
import { UserDetailsResponseDto } from './dto/response/user-details-response.dto';
import { UserResponseDto } from './dto/response/user-response.dto';

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly rbacService: RbacService,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async create(dto: CreateUserDto, actor: ActorContext): Promise<UserResponseDto> {
    const { role, overrides } = await this.rbacService.getNewUserAccess(
      actor.userId,
      dto.role,
      dto.permissionNames,
    );
    const passwordHash = await this.passwordHasher.hash(dto.password);
    try {
      const user = await this.usersRepository.create({
        username: dto.username.toLowerCase(),
        mobileNumber: normalizeMobileNumber(dto.mobileNumber),
        passwordHash,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        email: normalizeEmail(dto.email),
        address: dto.address.trim(),
        roles: [role],
        permissionOverrides: overrides,
        ...toAuditFields(actor),
      });
      return createUserTransformer(user);
    } catch (error) {
      throw toConflictIfDuplicate(error);
    }
  }

  async listAssignablePermissions(actor: ActorContext): Promise<AssignablePermissionResponseDto[]> {
    return listAssignablePermissionsTransformer(
      await this.rbacService.listAssignablePermissions(actor.userId),
    );
  }

  async list(dto: ListUsersDto, actor: ActorContext): Promise<UserListResponseDto> {
    const { pagination, status, role, search, type } = dto;
    const { page, pageSize } = pagination;
    const { data, total } = await this.usersRepository.list({
      page,
      pageSize,
      status,
      search,
      roleCode: role,
      isAdmin: type && type === 'admins',
      // Admins manage each other from this list, and nobody manages themselves.
      excludedId: type === 'admins' ? actor.userId : undefined,
    });
    return listUsersTransformer(data, { page, pageSize, total });
  }

  async getById(id: string): Promise<UserDetailsResponseDto> {
    const [user, admin, permissions] = await Promise.all([
      this.usersRepository.findProfile(id),
      this.usersRepository.findAdmin(id),
      this.rbacService.getPermissions(id),
    ]);
    if (!user) {
      throw new NotFoundException(ERROR_MESSAGES.USERS.NOT_FOUND);
    }
    return getUserTransformer(user, { permissions, isAdmin: admin !== null });
  }

  async update(id: string, dto: UpdateUserDto, actor: ActorContext): Promise<UserResponseDto> {
    const fields = Object.keys(dto);
    if (fields.length === 0) {
      throw new BadRequestException(ERROR_MESSAGES.USERS.NO_FIELDS_TO_UPDATE);
    }
    if (dto.status && id === actor.userId) {
      throw new ForbiddenException(ERROR_MESSAGES.USERS.OWN_STATUS_CHANGE);
    }
    await this.rbacService.assertCanManageUser(actor.userId, id);
    try {
      const result = await this.usersRepository.update({
        id,
        data: {
          firstName: dto.firstName?.trim(),
          lastName: dto.lastName?.trim(),
          mobileNumber: dto.mobileNumber && normalizeMobileNumber(dto.mobileNumber),
          email: dto.email ? normalizeEmail(dto.email) : dto.email,
          address: dto.address?.trim(),
          theme: dto.theme,
          status: dto.status,
        },
        fields,
        ...toAuditFields(actor),
      });
      if (result.status === 'not_found') {
        throw new NotFoundException(ERROR_MESSAGES.USERS.NOT_FOUND);
      }
      if (result.status === 'last_active_super_admin') {
        throw new ConflictException(ERROR_MESSAGES.USERS.LAST_SUPER_ADMIN_STATUS);
      }
      return updateUserTransformer(result.user);
    } catch (error) {
      throw toConflictIfDuplicate(error);
    }
  }

  async delete(id: string, actor: ActorContext): Promise<void> {
    if (id === actor.userId) {
      throw new ForbiddenException(ERROR_MESSAGES.USERS.OWN_DELETE);
    }
    await this.rbacService.assertCanManageUser(actor.userId, id);
    const result = await this.usersRepository.softDelete({ id, ...toAuditFields(actor) });
    if (result === 'not_found') {
      throw new NotFoundException(ERROR_MESSAGES.USERS.NOT_FOUND);
    }
    if (result === 'last_active_super_admin') {
      throw new ConflictException(ERROR_MESSAGES.USERS.LAST_SUPER_ADMIN_DELETE);
    }
  }

  async replaceRoles(
    id: string,
    dto: ReplaceUserRolesDto,
    actor: ActorContext,
  ): Promise<UserResponseDto> {
    await this.rbacService.assertCanChangeAccess(actor.userId, id);
    const roles = await this.rbacService.getAssignableRoles(actor.userId, dto.roleIds);
    const result = await this.usersRepository.replaceRoles({
      id,
      roles,
      ...toAuditFields(actor),
    });
    if (result.status === 'not_found') {
      throw new NotFoundException(ERROR_MESSAGES.USERS.NOT_FOUND);
    }
    if (result.status === 'last_active_super_admin') {
      throw new ConflictException(ERROR_MESSAGES.USERS.LAST_SUPER_ADMIN_ROLE);
    }
    return replaceUserRolesTransformer(result.user);
  }

  async replacePermissions(
    id: string,
    dto: ReplaceUserPermissionsDto,
    actor: ActorContext,
  ): Promise<UserResponseDto> {
    const target = await this.usersRepository.findProfile(id);
    if (!target) {
      throw new NotFoundException(ERROR_MESSAGES.USERS.NOT_FOUND);
    }
    // Also covers what the replacement takes away: it needs every permission the target holds.
    await this.rbacService.assertCanChangeAccess(actor.userId, id);
    if (target.roles.some(({ role }) => role.isSuperAdmin)) {
      throw new ForbiddenException(ERROR_MESSAGES.USERS.SUPER_ADMIN_PERMISSIONS);
    }
    await this.rbacService.assertCanDelegatePermissions(actor.userId, dto.permissionNames);
    const permissions = await this.rbacService.getPermissionOverrides(
      actor.userId,
      target.roles.map(({ role }) => role.id),
      dto.permissionNames,
    );
    const user = await this.usersRepository.replacePermissions({
      id,
      permissions,
      ...toAuditFields(actor),
    });
    return replaceUserPermissionsTransformer(user);
  }
}

function toAuditFields(actor: ActorContext): { actorId: string; context: ClientContext } {
  return {
    actorId: actor.userId,
    context: { ipAddress: actor.ipAddress, userAgent: actor.userAgent },
  };
}

function toConflictIfDuplicate(error: unknown): unknown {
  return error instanceof UniqueConstraintViolation
    ? new ConflictException(ERROR_MESSAGES.USERS.DUPLICATE)
    : error;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizeMobileNumber(mobileNumber: string): string {
  return mobileNumber.replace(/[\s()-]/g, '');
}
