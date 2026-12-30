import {
  Body,
  Controller,
  Delete,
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
import { CREATE_ADMINS_PERMISSION } from '../../rbac/rbac.constants';
import { AdminUsersService } from './admin-users.service';
import { CreateUserDto } from './dto/request/create-user.dto';
import { ListUsersDto } from './dto/request/list-users.dto';
import { ReplaceUserPermissionsDto } from './dto/request/replace-user-permissions.dto';
import { ReplaceUserRolesDto } from './dto/request/replace-user-roles.dto';
import { UpdateUserDto } from './dto/request/update-user.dto';
import { AssignablePermissionResponseDto } from './dto/response/assignable-permission-response.dto';
import { UserDetailsResponseDto } from './dto/response/user-details-response.dto';
import { UserListResponseDto } from './dto/response/user-list-response.dto';
import { UserResponseDto } from './dto/response/user-response.dto';

/** Admins are users too, so they have no controller of their own. */
@ApiTags('admin / users')
@ApiBearerAuth()
@Controller('admin/users')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class AdminUsersController {
  constructor(private readonly adminUsersService: AdminUsersService) {}

  // A POST so the filters are a payload, which keeps searched names and emails out of URLs.
  @Post('list')
  @RequirePermissions('users:read')
  @ApiResult({
    summary: 'List users or admins, one page at a time',
    description:
      'Send `type` as `users` or `admins`, the page in `pagination`, and optional filters. Newest first.',
    message: SUCCESS_MESSAGES.USERS.LISTED,
    type: UserListResponseDto,
  })
  list(
    @Body() dto: ListUsersDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<UserListResponseDto> {
    return this.adminUsersService.list(dto, actor);
  }

  @Post()
  // The service also checks the permission needed for the role in the payload.
  @RequirePermissions('users:create')
  @ApiResult({
    summary: 'Create a user or admin',
    description:
      '`role` decides what they are, such as `DELIVERY_USER`, `ACCOUNT_ADMIN`, or `SUB_ADMIN`. A sub-admin also needs `permissionNames`: everything they may do. Creating a sub-admin needs `admins:create`, and any other role needs `users:assign-role`. Nobody can create a super-admin.',
    status: HttpStatus.CREATED,
    message: SUCCESS_MESSAGES.USERS.CREATED,
    type: UserResponseDto,
  })
  create(
    @Body() dto: CreateUserDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<UserResponseDto> {
    return this.adminUsersService.create(dto, actor);
  }

  @Get('assignable-permissions')
  @RequirePermissions(CREATE_ADMINS_PERMISSION)
  @ApiResult({
    summary: 'List the permissions the signed-in user can give to a sub-admin',
    message: SUCCESS_MESSAGES.RBAC.PERMISSIONS_LISTED,
    type: AssignablePermissionResponseDto,
    isArray: true,
  })
  listAssignablePermissions(
    @CurrentActor() actor: ActorContext,
  ): Promise<AssignablePermissionResponseDto[]> {
    return this.adminUsersService.listAssignablePermissions(actor);
  }

  @Get(':id')
  @RequirePermissions('users:read')
  @ApiResult({
    summary: 'Get one user or admin with their roles and permissions',
    message: SUCCESS_MESSAGES.USERS.RETRIEVED,
    type: UserDetailsResponseDto,
  })
  getById(@Param('id', ParseUUIDPipe) id: string): Promise<UserDetailsResponseDto> {
    return this.adminUsersService.getById(id);
  }

  @Patch(':id')
  @RequirePermissions('users:update')
  @ApiResult({
    summary: 'Update a user or admin, or activate and deactivate them',
    description: 'Send only the fields to change. Only super-admins can update admins.',
    message: SUCCESS_MESSAGES.USERS.UPDATED,
    type: UserResponseDto,
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<UserResponseDto> {
    return this.adminUsersService.update(id, dto, actor);
  }

  @Delete(':id')
  @RequirePermissions('users:delete')
  @ApiResult({
    summary: 'Delete a user or admin',
    description:
      'They disappear from the lists and can no longer sign in, but their record is kept. Only super-admins can delete admins.',
    message: SUCCESS_MESSAGES.USERS.DELETED,
  })
  delete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentActor() actor: ActorContext,
  ): Promise<void> {
    return this.adminUsersService.delete(id, actor);
  }

  @Post(':id/roles')
  @RequirePermissions('users:assign-role')
  @ApiResult({
    summary: 'Replace the roles of a user',
    description: 'Signs the user out. Only super-admins can give an admin role.',
    message: SUCCESS_MESSAGES.USERS.ROLES_UPDATED,
    type: UserResponseDto,
  })
  replaceRoles(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplaceUserRolesDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<UserResponseDto> {
    return this.adminUsersService.replaceRoles(id, dto, actor);
  }

  @Post(':id/permissions')
  @RequirePermissions('users:assign-permission')
  @ApiResult({
    summary: 'Replace everything a user or admin may do',
    description:
      'Send the complete list in `permissionNames`. Signs the user out. Only super-admins can change admins or give admin permissions.',
    message: SUCCESS_MESSAGES.USERS.PERMISSIONS_UPDATED,
    type: UserResponseDto,
  })
  replacePermissions(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplaceUserPermissionsDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<UserResponseDto> {
    return this.adminUsersService.replacePermissions(id, dto, actor);
  }
}
