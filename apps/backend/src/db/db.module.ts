import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuditRepository } from './audit/audit.repository';
import { AuthRepository } from './auth/auth.repository';
import { RbacRepository } from './rbac/rbac.repository';
import { UsersRepository } from './users/users.repository';

@Module({
  imports: [PrismaModule],
  providers: [AuditRepository, AuthRepository, RbacRepository, UsersRepository],
  exports: [AuditRepository, AuthRepository, RbacRepository, UsersRepository],
})
export class DbModule {}
