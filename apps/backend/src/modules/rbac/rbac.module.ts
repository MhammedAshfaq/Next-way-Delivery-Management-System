import { Module } from '@nestjs/common';
import { DbModule } from '../../db/db.module';
import { PermissionsGuard } from './guards/permissions.guard';
import { RbacService } from './rbac.service';

@Module({
  imports: [DbModule],
  providers: [RbacService, PermissionsGuard],
  exports: [RbacService, PermissionsGuard],
})
export class RbacModule {}
