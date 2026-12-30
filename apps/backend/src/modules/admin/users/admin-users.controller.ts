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
  Query,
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
import { AdminUsersService } from './admin-users.service';
import { CreateUserDto } from './dto/request/create-user.dto';
import { ListUsersDto } from './dto/request/list-users.dto';
import { ReplaceUserPermissionsDto } from './dto/request/replace-user-permissions.dto';
import { ReplaceUserRolesDto } from './dto/request/replace-user-roles.dto';
import { UpdateUserDto } from './dto/request/update-user.dto';
import { UserListResponseDto } from './dto/response/user-list-response.dto';
import { UserResponseDto } from './dto/response/user-response.dto';

@ApiTags('admin / users')
@ApiBearerAuth()
@Controller('admin/users')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class AdminUsersController {
  constructor(private readonly adminUsersService: AdminUsersService) {}

  @Post()
  @RequirePermissions('users:create', 'users:assign-role')
  @ApiResult({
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

  @Get()
  @RequirePermissions('users:read')
  @ApiResult({ message: SUCCESS_MESSAGES.USERS.LISTED, type: UserListResponseDto })
  list(@Query() dto: ListUsersDto): Promise<UserListResponseDto> {
    return this.adminUsersService.list(dto);
  }

  @Get(':id')
  @RequirePermissions('users:read')
  @ApiResult({ message: SUCCESS_MESSAGES.USERS.RETRIEVED, type: UserResponseDto })
  getById(@Param('id', ParseUUIDPipe) id: string): Promise<UserResponseDto> {
    return this.adminUsersService.getById(id);
  }

  @Patch(':id')
  @RequirePermissions('users:update')
  @ApiResult({ message: SUCCESS_MESSAGES.USERS.UPDATED, type: UserResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<UserResponseDto> {
    return this.adminUsersService.update(id, dto, actor);
  }

  @Delete(':id')
  @RequirePermissions('users:delete')
  @ApiResult({ message: SUCCESS_MESSAGES.USERS.DELETED })
  delete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentActor() actor: ActorContext,
  ): Promise<void> {
    return this.adminUsersService.delete(id, actor);
  }

  @Post(':id/roles')
  @RequirePermissions('users:assign-role')
  @ApiResult({ message: SUCCESS_MESSAGES.USERS.ROLES_UPDATED, type: UserResponseDto })
  replaceRoles(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplaceUserRolesDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<UserResponseDto> {
    return this.adminUsersService.replaceRoles(id, dto, actor);
  }

  @Post(':id/permissions')
  @RequirePermissions('users:assign-permission')
  @ApiResult({ message: SUCCESS_MESSAGES.USERS.PERMISSIONS_UPDATED, type: UserResponseDto })
  replacePermissions(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplaceUserPermissionsDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<UserResponseDto> {
    return this.adminUsersService.replacePermissions(id, dto, actor);
  }
}
