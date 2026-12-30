import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { ERROR_MESSAGES } from '../../common/constants/messages.constants';
import { DbModule } from '../../db/db.module';
import { MailerModule } from '../../mailer/mailer.module';
import { AuditModule } from '../audit/audit.module';
import { RbacModule } from '../rbac/rbac.module';
import { JWT_AUDIENCE, JWT_ISSUER } from './auth.constants';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AccessTokenGuard } from './guards/access-token.guard';
import { PasswordHasher } from './password-hasher.service';
import { SecurityCryptoService } from './security-crypto.service';

@Module({
  imports: [
    DbModule,
    AuditModule,
    MailerModule,
    RbacModule,
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 30 }],
      errorMessage: ERROR_MESSAGES.COMMON.TOO_MANY_REQUESTS,
    }),
    // Global because every module that uses AccessTokenGuard needs JwtService.
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        signOptions: {
          algorithm: 'HS256' as const,
          issuer: JWT_ISSUER,
          audience: JWT_AUDIENCE,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, SecurityCryptoService, PasswordHasher, AccessTokenGuard],
  exports: [AuthService, PasswordHasher, AccessTokenGuard],
})
export class AuthModule {}
