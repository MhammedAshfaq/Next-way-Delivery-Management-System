import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuditRepository } from './audit/audit.repository';
import { AuthRepository } from './auth/auth.repository';
import { MerchantsRepository } from './merchants/merchants.repository';
import { PasskeysRepository } from './passkeys/passkeys.repository';
import { RbacRepository } from './rbac/rbac.repository';
import { UsersRepository } from './users/users.repository';

const REPOSITORIES = [
  AuditRepository,
  AuthRepository,
  MerchantsRepository,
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
