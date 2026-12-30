import { Module } from '@nestjs/common';
import { DbModule } from '../../db/db.module';
import { AuthModule } from '../auth/auth.module';
import { RbacModule } from '../rbac/rbac.module';
import { AdminPermissionsController } from './roles/admin-permissions.controller';
import { AdminRolesController } from './roles/admin-roles.controller';
import { AdminRolesService } from './roles/admin-roles.service';
import { AdminUsersController } from './users/admin-users.controller';
import { AdminUsersService } from './users/admin-users.service';

@Module({
  imports: [AuthModule, RbacModule, DbModule],
  controllers: [AdminUsersController, AdminRolesController, AdminPermissionsController],
  providers: [AdminUsersService, AdminRolesService],
})
export class AdminModule {}
