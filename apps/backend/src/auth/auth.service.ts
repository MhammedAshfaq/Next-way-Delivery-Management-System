import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { AuthRepository, DatabaseSession } from '../db/auth/auth.repository';
import { MailerService } from '../mailer/mailer.service';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  JWT_AUDIENCE,
  JWT_ISSUER,
  LOGIN_LOCK_MS,
  LOGIN_LOCK_THRESHOLD,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_RESET_COOLDOWN_MS,
  PASSWORD_RESET_TTL_MS,
  REFRESH_TOKEN_TTL_MS,
} from './auth.constants';
import { SecurityCryptoService } from './security-crypto.service';
import { AuthJwtClaims } from './auth.types';
import { PasswordHasher } from './password-hasher.service';

type SessionDetails = DatabaseSession;

interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly repository: AuthRepository,
    private readonly jwt: JwtService,
    private readonly crypto: SecurityCryptoService,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async login(
    username: string,
    password: string,
    session: SessionDetails,
  ): Promise<IssuedTokens> {
    const normalizedUsername = username.trim().toLowerCase();
    const user = await this.repository.findLoginUser(normalizedUsername);

    const passwordIsValid = user
      ? await this.passwordHasher.verify(user.passwordHash, password)
      : (await this.passwordHasher.verifyUnknownUser(password), false);
    const now = new Date();
    if (
      !user ||
      !passwordIsValid ||
      user.status !== 'ACTIVE' ||
      (user.lockedUntil && user.lockedUntil > now)
    ) {
      if (user?.status === 'ACTIVE' && !user.deletedAt && (!passwordIsValid || (user.lockedUntil && user.lockedUntil > now))) {
        if (!user.lockedUntil || user.lockedUntil <= now) {
          await this.recordFailedLogin(user.id);
        }
      }
      return this.rejectLogin(user?.id, session);
    }

    const tokens = await this.issueTokens(
      user.id,
      user.passwordHash,
      session,
      'auth.login.succeeded',
    );
    // The account was locked, disabled, or given a new password while verifying.
    return tokens ?? this.rejectLogin(user.id, session);
  }

  async refresh(
    rawToken: string,
    session: SessionDetails,
  ): Promise<IssuedTokens> {
    const tokenHash = this.crypto.hash(rawToken);
    const existing = await this.repository.findRefreshSession(tokenHash);
    if (!existing) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    const nextRawToken = this.crypto.randomToken();
    const nextHash = this.crypto.hash(nextRawToken);
    const nextId = randomUUID();
    const accessToken = await this.signToken(existing.userId, existing.familyId, ACCESS_TOKEN_TTL_SECONDS);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_MS);
    const result = await this.repository.rotateRefreshSession({
      existing,
      nextId,
      nextHash,
      expiresAt,
      session,
    });

    if (result === 'reused') {
      throw new UnauthorizedException('Refresh token reuse detected; the session was revoked');
    }
    if (result === 'invalid') {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    return {
      accessToken,
      refreshToken: nextRawToken,
      tokenType: 'Bearer',
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    };
  }

  async logout(userId: string, rawToken: string, session: SessionDetails): Promise<{ status: 'logged_out' }> {
    const revoked = await this.repository.logout(
      userId,
      this.crypto.hash(rawToken),
    );
    if (revoked) {
      await this.audit.record('auth.logout', {
        actorUserId: userId,
        targetUserId: userId,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
      });
    }
    return { status: 'logged_out' };
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    session: SessionDetails,
  ): Promise<{ status: 'password_changed' }> {
    this.validatePasswordLength(newPassword);
    const user = await this.repository.findUserPassword(userId);
    if (!user || !(await this.passwordHasher.verify(user.passwordHash, currentPassword))) {
      throw new UnauthorizedException('Invalid current password');
    }
    const passwordHash = await this.hashPassword(newPassword);
    await this.repository.changePassword(userId, passwordHash, session);
    return { status: 'password_changed' };
  }

  async forgotPassword(email: string, session: SessionDetails): Promise<{ message: string }> {
    if (!this.mailer.isConfigured()) {
      throw new ServiceUnavailableException('Password reset email is not configured');
    }

    // Not awaited: response time must not reveal whether the account exists.
    void this.deliverPasswordReset(email.trim().toLowerCase(), session).catch(
      (error: unknown) => {
        this.logger.error(
          `Password reset processing failed: ${error instanceof Error ? error.name : 'Unknown error'}`,
        );
      },
    );
    return { message: 'If the account is eligible, password reset instructions will be sent.' };
  }

  private async deliverPasswordReset(
    normalizedEmail: string,
    session: SessionDetails,
  ): Promise<void> {
    const user = await this.repository.findEligiblePasswordResetUser(normalizedEmail);
    if (user?.email) {
      const token = this.crypto.randomToken();
      const tokenHash = this.crypto.hash(token);
      const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
      const saved = await this.repository.savePasswordResetToken(
        user.id,
        tokenHash,
        expiresAt,
        PASSWORD_RESET_COOLDOWN_MS,
      );
      if (!saved) {
        return;
      }
      let deliverySucceeded = true;
      try {
        await this.mailer.sendPasswordReset(user.email, token);
      } catch {
        await this.repository.clearPasswordResetToken(user.id, tokenHash);
        this.logger.error('Password reset email delivery failed');
        deliverySucceeded = false;
      }
      await this.audit.record(
        deliverySucceeded
          ? 'auth.password_reset.requested'
          : 'auth.password_reset.delivery_failed',
        {
          targetUserId: user.id,
          ipAddress: session.ipAddress,
          userAgent: session.userAgent,
        },
      );
    }
  }

  async resetPassword(
    token: string,
    newPassword: string,
    session: SessionDetails,
  ): Promise<{ status: 'password_reset' }> {
    this.validatePasswordLength(newPassword);
    const tokenHash = this.crypto.hash(token);
    const user = await this.repository.findUserByValidResetToken(tokenHash);
    if (!user) {
      throw new UnauthorizedException('The password reset token is invalid or expired');
    }
    const passwordHash = await this.hashPassword(newPassword);
    const updated = await this.repository.completePasswordReset({
      userId: user.id,
      tokenHash,
      passwordHash,
      context: session,
    });
    if (!updated) {
      throw new UnauthorizedException('The password reset token is invalid or expired');
    }
    return { status: 'password_reset' };
  }

  private async rejectLogin(
    targetUserId: string | undefined,
    session: SessionDetails,
  ): Promise<never> {
    await this.audit.record('auth.login.failed', {
      targetUserId,
      ipAddress: session.ipAddress,
      userAgent: session.userAgent,
    });
    throw new UnauthorizedException('Invalid username or password');
  }

  private async issueTokens(
    userId: string,
    passwordHash: string,
    session: SessionDetails,
    eventType: string,
  ): Promise<IssuedTokens | null> {
    const refreshToken = this.crypto.randomToken();
    const tokenHash = this.crypto.hash(refreshToken);
    const familyId = randomUUID();
    const accessToken = await this.signToken(userId, familyId, ACCESS_TOKEN_TTL_SECONDS);
    const now = new Date();
    const issued = await this.repository.issueTokens({
      userId,
      passwordHash,
      tokenHash,
      familyId,
      expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
      session,
      eventType,
    });
    if (!issued) {
      return null;
    }
    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    };
  }

  private async signToken(
    userId: string,
    sessionId: string,
    expiresIn: number,
  ): Promise<string> {
    const claims: AuthJwtClaims = {
      sub: userId,
      sid: sessionId,
      purpose: 'access',
      jti: randomUUID(),
    };
    return this.jwt.signAsync(claims, {
      algorithm: 'HS256',
      expiresIn,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
  }

  private async recordFailedLogin(userId: string): Promise<void> {
    await this.repository.recordFailedLogin(
      userId,
      LOGIN_LOCK_THRESHOLD,
      LOGIN_LOCK_MS,
    );
  }

  private async hashPassword(password: string): Promise<string> {
    return this.passwordHasher.hash(password);
  }

  private validatePasswordLength(password: string): void {
    if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
      throw new BadRequestException(
        `Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters`,
      );
    }
  }
}
