import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/auth.types';
import { AccessTokenGuard } from '../auth/auth.guards';
import { RequirePermissions } from '../auth/auth.decorators';
import { PermissionsGuard } from '../rbac/rbac.guards';
import { UsersService } from './users.service';
import {
  CreateUserDto,
  ListUsersDto,
  ReplaceUserPermissionsDto,
  ReplaceUserRolesDto,
  UpdateUserDto,
  UpdateUserStatusDto,
} from './users.dto';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post()
  @RequirePermissions('users:create', 'users:assign-role')
  @ApiCreatedResponse({ description: 'User created with authorized role assignments.' })
  create(
    @Req() request: AuthenticatedRequest,
    @Headers('user-agent') userAgent: string | undefined,
    @Body() body: CreateUserDto,
  ): Promise<unknown> {
    return this.users.create(request.user.userId, body, request.ip, userAgent);
  }

  @Get()
  @RequirePermissions('users:read')
  @ApiOkResponse({ description: 'Paginated users.' })
  list(@Query() query: ListUsersDto): Promise<unknown> {
    return this.users.list(query);
  }

  @Get(':id')
  @RequirePermissions('users:read')
  @ApiOkResponse({ description: 'User profile without credential fields.' })
  getById(@Param('id', ParseUUIDPipe) id: string): Promise<unknown> {
    return this.users.getById(id);
  }

  @Patch(':id')
  @RequirePermissions('users:update')
  @ApiOkResponse({ description: 'Profile updated.' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Headers('user-agent') userAgent: string | undefined,
    @Body() body: UpdateUserDto,
  ): Promise<unknown> {
    return this.users.update(request.user.userId, id, body, request.ip, userAgent);
  }

  @Patch(':id/status')
  @RequirePermissions('users:update')
  @ApiOkResponse({ description: 'User status changed.' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Headers('user-agent') userAgent: string | undefined,
    @Body() body: UpdateUserStatusDto,
  ): Promise<unknown> {
    return this.users.updateStatus(
      request.user.userId,
      id,
      body.status,
      request.ip,
      userAgent,
    );
  }

  @Post(':id/roles')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('users:assign-role')
  @ApiOkResponse({ description: 'User role assignments replaced.' })
  replaceRoles(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Headers('user-agent') userAgent: string | undefined,
    @Body() body: ReplaceUserRolesDto,
  ): Promise<unknown> {
    return this.users.replaceRoles(request.user.userId, id, body, request.ip, userAgent);
  }

  @Post(':id/permissions')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('users:assign-permission')
  @ApiOkResponse({ description: 'User permission overrides replaced.' })
  replacePermissions(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Headers('user-agent') userAgent: string | undefined,
    @Body() body: ReplaceUserPermissionsDto,
  ): Promise<unknown> {
    return this.users.replacePermissions(
      request.user.userId,
      id,
      body,
      request.ip,
      userAgent,
    );
  }
}
