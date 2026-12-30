import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ERROR_MESSAGES } from '../../../common/constants/messages.constants';
import { RbacRepository } from '../../../db/rbac/rbac.repository';
import { UniqueConstraintViolation } from '../../../db/repository-errors';
import { listPermissionsTransformer } from '../../../transformers/admin/permission.transformer';
import {
  createRoleTransformer,
  listRolesTransformer,
  updateRoleTransformer,
} from '../../../transformers/admin/role.transformer';
import { ActorContext } from '../../../types/auth/request-context.types';
import { RbacService } from '../../rbac/rbac.service';
import { CreateRoleDto } from './dto/request/create-role.dto';
import { ReplaceRolePermissionsDto } from './dto/request/replace-role-permissions.dto';
import { UpdateRoleDto } from './dto/request/update-role.dto';
import { PermissionResponseDto } from './dto/response/permission-response.dto';
import { RoleResponseDto, RoleWithPermissionsResponseDto } from './dto/response/role-response.dto';

@Injectable()
export class AdminRolesService {
  constructor(
    private readonly rbacRepository: RbacRepository,
    private readonly rbacService: RbacService,
  ) {}

  async listRoles(): Promise<RoleWithPermissionsResponseDto[]> {
    const roles = await this.rbacRepository.listRoles();
    return listRolesTransformer(roles);
  }

  async listPermissions(): Promise<PermissionResponseDto[]> {
    const permissions = await this.rbacRepository.listPermissions();
    return listPermissionsTransformer(permissions);
  }

  async createRole(dto: CreateRoleDto, actor: ActorContext): Promise<RoleResponseDto> {
    try {
      const role = await this.rbacRepository.createRole(dto, actor.userId, {
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
      });
      return createRoleTransformer(role);
    } catch (error) {
      if (error instanceof UniqueConstraintViolation) {
        throw new ConflictException(ERROR_MESSAGES.RBAC.ROLE_DUPLICATE);
      }
      throw error;
    }
  }

  async updateRole(id: string, dto: UpdateRoleDto, actor: ActorContext): Promise<RoleResponseDto> {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(ERROR_MESSAGES.RBAC.ROLE_NO_FIELDS_TO_UPDATE);
    }
    const result = await this.rbacRepository.updateRole(id, actor.userId, dto, {
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
    });
    if (result.status === 'not_found') {
      throw new NotFoundException(ERROR_MESSAGES.RBAC.ROLE_NOT_FOUND);
    }
    if (result.status === 'protected_role') {
      throw new ForbiddenException(ERROR_MESSAGES.RBAC.SUPER_ADMIN_ROLE_MUST_STAY_ACTIVE);
    }
    return updateRoleTransformer(result.role);
  }

  async replaceRolePermissions(
    id: string,
    dto: ReplaceRolePermissionsDto,
    actor: ActorContext,
  ): Promise<void> {
    this.rbacService.assertNotFullAccess(dto.permissionNames);
    await this.rbacService.assertCanDelegatePermissions(actor.userId, dto.permissionNames);
    const result = await this.rbacRepository.replaceRolePermissions(
      id,
      actor.userId,
      dto.permissionNames,
      { ipAddress: actor.ipAddress, userAgent: actor.userAgent },
    );
    if (result === 'not_found') {
      throw new NotFoundException(ERROR_MESSAGES.RBAC.ROLE_NOT_FOUND);
    }
    if (result === 'protected_role') {
      throw new ForbiddenException(ERROR_MESSAGES.RBAC.SUPER_ADMIN_ROLE_PROTECTED);
    }
  }
}
