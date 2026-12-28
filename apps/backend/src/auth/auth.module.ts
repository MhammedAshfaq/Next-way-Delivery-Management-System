import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuditModule } from '../audit/audit.module';
import { DbModule } from '../db/db.module';
import { MailerModule } from '../mailer/mailer.module';
import { AccessTokenGuard } from './auth.guards';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SecurityCryptoService } from './security-crypto.service';
import { PasswordHasher } from './password-hasher.service';
import { JWT_AUDIENCE, JWT_ISSUER } from './auth.constants';

@Module({
  imports: [
    ConfigModule,
    DbModule,
    AuditModule,
    MailerModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 30 }]),
    JwtModule.registerAsync({
      global: true,
      imports: [ConfigModule],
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
  exports: [AuthService, SecurityCryptoService, PasswordHasher, AccessTokenGuard],
})
export class AuthModule {}
