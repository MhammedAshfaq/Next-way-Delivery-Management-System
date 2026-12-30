import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SUCCESS_MESSAGES } from '../../../common/constants/messages.constants';
import { CurrentActor } from '../../../common/decorators/request-context.decorator';
import { ApiResult } from '../../../common/response/api-result.decorator';
import { ActorContext } from '../../../types/auth/request-context.types';
import { AccessTokenGuard } from '../../auth/guards/access-token.guard';
import { RequirePermissions } from '../../rbac/decorators/require-permissions.decorator';
import { PermissionsGuard } from '../../rbac/guards/permissions.guard';
import { AdminRolesService } from './admin-roles.service';
import { CreateRoleDto } from './dto/request/create-role.dto';
import { ReplaceRolePermissionsDto } from './dto/request/replace-role-permissions.dto';
import { UpdateRoleDto } from './dto/request/update-role.dto';
import { RoleResponseDto, RoleWithPermissionsResponseDto } from './dto/response/role-response.dto';

@ApiTags('admin / roles')
@ApiBearerAuth()
@Controller('admin/roles')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class AdminRolesController {
  constructor(private readonly adminRolesService: AdminRolesService) {}

  @Get()
  @RequirePermissions('roles:read')
  @ApiResult({
    summary: 'List the active roles with their permissions',
    description: '`isAdmin` tells whether a role makes someone an admin.',
    message: SUCCESS_MESSAGES.RBAC.ROLES_LISTED,
    type: RoleWithPermissionsResponseDto,
    isArray: true,
  })
  list(): Promise<RoleWithPermissionsResponseDto[]> {
    return this.adminRolesService.listRoles();
  }

  @Post()
  @RequirePermissions('roles:manage')
  @ApiResult({
    summary: 'Create a role',
    description: 'It starts without permissions.',
    status: HttpStatus.CREATED,
    message: SUCCESS_MESSAGES.RBAC.ROLE_CREATED,
    type: RoleResponseDto,
  })
  create(
    @Body() dto: CreateRoleDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<RoleResponseDto> {
    return this.adminRolesService.createRole(dto, actor);
  }

  @Patch(':id')
  @RequirePermissions('roles:manage')
  @ApiResult({
    summary: 'Update a role',
    description: 'The super-admin role is protected.',
    message: SUCCESS_MESSAGES.RBAC.ROLE_UPDATED,
    type: RoleResponseDto,
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<RoleResponseDto> {
    return this.adminRolesService.updateRole(id, dto, actor);
  }

  @Post(':id/permissions')
  @RequirePermissions('roles:manage')
  @ApiResult({
    summary: 'Replace the permissions of a role',
    description: 'Signs out everyone who has the role. The super-admin role is protected.',
    message: SUCCESS_MESSAGES.RBAC.ROLE_PERMISSIONS_UPDATED,
  })
  replacePermissions(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplaceRolePermissionsDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<void> {
    return this.adminRolesService.replaceRolePermissions(id, dto, actor);
  }
}
