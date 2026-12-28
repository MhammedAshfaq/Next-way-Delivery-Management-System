import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AccessTokenGuard } from '../auth/auth.guards';
import { RequirePermissions } from '../auth/auth.decorators';
import { PermissionsGuard } from './rbac.guards';
import { RbacService } from './rbac.service';

@ApiTags('permissions')
@ApiBearerAuth()
@Controller('permissions')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class PermissionsController {
  constructor(private readonly rbac: RbacService) {}

  @Get()
  @RequirePermissions('roles:read')
  @ApiOkResponse({ description: 'Registered permissions.' })
  list(): Promise<unknown[]> {
    return this.rbac.listPermissions();
  }
}
