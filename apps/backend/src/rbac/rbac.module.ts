import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DbModule } from '../db/db.module';
import { PermissionsGuard, RolesGuard } from './rbac.guards';
import { PermissionsController } from './permissions.controller';
import { RolesController } from './roles.controller';
import { RbacService } from './rbac.service';

@Module({
  imports: [AuthModule, DbModule],
  controllers: [RolesController, PermissionsController],
  providers: [RbacService, RolesGuard, PermissionsGuard],
  exports: [RbacService, RolesGuard, PermissionsGuard],
})
export class RbacModule {}
