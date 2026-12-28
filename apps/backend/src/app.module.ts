import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { validateEnvironment } from './config/environment';
import { DbModule } from './db/db.module';
import { HealthController } from './health.controller';
import { RbacModule } from './rbac/rbac.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    DbModule,
    AuditModule,
    AuthModule,
    RbacModule,
    UsersModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
