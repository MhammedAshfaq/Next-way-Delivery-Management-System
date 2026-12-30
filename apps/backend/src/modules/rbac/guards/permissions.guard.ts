import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ERROR_MESSAGES } from '../../../common/constants/messages.constants';
import { AuthenticatedRequest } from '../../../types/auth/auth.types';
import { REQUIRED_PERMISSIONS } from '../decorators/require-permissions.decorator';
import { RbacService } from '../rbac.service';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rbacService: RbacService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions =
      this.reflector.getAllAndOverride<string[] | undefined>(REQUIRED_PERMISSIONS, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    if (requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!(await this.rbacService.hasAllPermissions(request.user.userId, requiredPermissions))) {
      throw new ForbiddenException(ERROR_MESSAGES.RBAC.INSUFFICIENT_PERMISSIONS);
    }
    return true;
  }
}
