import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuditRepository } from './audit/audit.repository';
import { AuthRepository } from './auth/auth.repository';
import { PasskeysRepository } from './passkeys/passkeys.repository';
import { RbacRepository } from './rbac/rbac.repository';
import { UsersRepository } from './users/users.repository';

const REPOSITORIES = [
  AuditRepository,
  AuthRepository,
  PasskeysRepository,
  RbacRepository,
  UsersRepository,
];

@Module({
  imports: [PrismaModule],
  providers: REPOSITORIES,
  exports: REPOSITORIES,
})
export class DbModule {}
