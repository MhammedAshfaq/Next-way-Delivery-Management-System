import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SUCCESS_MESSAGES } from '../../../common/constants/messages.constants';
import { ApiResult } from '../../../common/response/api-result.decorator';
import { AccessTokenGuard } from '../../auth/guards/access-token.guard';
import { RequirePermissions } from '../../rbac/decorators/require-permissions.decorator';
import { PermissionsGuard } from '../../rbac/guards/permissions.guard';
import { AdminRolesService } from './admin-roles.service';
import { PermissionResponseDto } from './dto/response/permission-response.dto';

@ApiTags('admin / permissions')
@ApiBearerAuth()
@Controller('admin/permissions')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class AdminPermissionsController {
  constructor(private readonly adminRolesService: AdminRolesService) {}

  @Get()
  @RequirePermissions('roles:read')
  @ApiResult({
    summary: 'List every permission that exists',
    message: SUCCESS_MESSAGES.RBAC.PERMISSIONS_LISTED,
    type: PermissionResponseDto,
    isArray: true,
  })
  list(): Promise<PermissionResponseDto[]> {
    return this.adminRolesService.listPermissions();
  }
}
