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
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/auth.types';
import { AccessTokenGuard } from '../auth/auth.guards';
import { RequirePermissions } from '../auth/auth.decorators';
import { PermissionsGuard } from './rbac.guards';
import { CreateRoleDto, ReplaceRolePermissionsDto, UpdateRoleDto } from './roles.dto';
import { RbacService } from './rbac.service';

@ApiTags('roles')
@ApiBearerAuth()
@Controller('roles')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class RolesController {
  constructor(private readonly rbac: RbacService) {}

  @Get()
  @RequirePermissions('roles:read')
  @ApiOkResponse({ description: 'Active roles and their permissions.' })
  list(): Promise<unknown[]> {
    return this.rbac.listRoles();
  }

  @Post()
  @RequirePermissions('roles:manage')
  @ApiCreatedResponse({ description: 'Role created.' })
  create(
    @Req() request: AuthenticatedRequest,
    @Headers('user-agent') userAgent: string | undefined,
    @Body() body: CreateRoleDto,
  ): Promise<unknown> {
    return this.rbac.createRole(request.user.userId, body, request.ip, userAgent);
  }

  @Patch(':id')
  @RequirePermissions('roles:manage')
  @ApiOkResponse({ description: 'Role updated.' })
  update(
    @Param('id', ParseUUIDPipe) roleId: string,
    @Req() request: AuthenticatedRequest,
    @Headers('user-agent') userAgent: string | undefined,
    @Body() body: UpdateRoleDto,
  ): Promise<unknown> {
    return this.rbac.updateRole(request.user.userId, roleId, body, request.ip, userAgent);
  }

  @Post(':id/permissions')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('roles:manage')
  @ApiOkResponse({ description: 'Role permissions replaced.' })
  async replacePermissions(
    @Param('id', ParseUUIDPipe) roleId: string,
    @Req() request: AuthenticatedRequest,
    @Headers('user-agent') userAgent: string | undefined,
    @Body() body: ReplaceRolePermissionsDto,
  ): Promise<{ status: 'updated' }> {
    await this.rbac.replaceRolePermissions(
      request.user.userId,
      roleId,
      body.permissionNames,
      request.ip,
      userAgent,
    );
    return { status: 'updated' };
  }
}
