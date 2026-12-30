import {
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { randomUUID } from "node:crypto";
import { ERROR_MESSAGES } from "../../common/constants/messages.constants";
import { AuthRepository } from "../../db/auth/auth.repository";
import { MailerService } from "../../mailer/mailer.service";
import {
  getCurrentUserTransformer,
  loginTransformer,
  refreshTransformer,
  updateCurrentUserTransformer,
} from "../../transformers/auth/auth.transformer";
import { AccessTokenClaims } from "../../types/auth/auth.types";
import {
  ActorContext,
  ClientContext,
  SessionContext,
} from "../../types/auth/request-context.types";
import { AuditService } from "../audit/audit.service";
import { RbacService } from "../rbac/rbac.service";
import { accountLockedException } from "./account-locked.exception";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  LOGIN_LOCK_MS,
  LOGIN_LOCK_THRESHOLD,
  PASSWORD_RESET_COOLDOWN_MS,
  PASSWORD_RESET_TTL_MS,
  REFRESH_TOKEN_TTL_MS,
} from "./auth.constants";
import { ChangePasswordDto } from "./dto/request/change-password.dto";
import { ForgotPasswordDto } from "./dto/request/forgot-password.dto";
import { LoginDto } from "./dto/request/login.dto";
import { LogoutDto } from "./dto/request/logout.dto";
import { RefreshTokenDto } from "./dto/request/refresh-token.dto";
import { ResetPasswordDto } from "./dto/request/reset-password.dto";
import { UpdateCurrentUserDto } from "./dto/request/update-current-user.dto";
import { CurrentUserResponseDto } from "./dto/response/current-user-response.dto";
import { TokenResponseDto } from "./dto/response/token-response.dto";
import { PasswordHasher } from "./password-hasher.service";
import { SecurityCryptoService } from "./security-crypto.service";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly authRepository: AuthRepository,
    private readonly jwtService: JwtService,
    private readonly cryptoService: SecurityCryptoService,
    private readonly auditService: AuditService,
    private readonly mailerService: MailerService,
    private readonly passwordHasher: PasswordHasher,
    private readonly rbacService: RbacService,
  ) {}

  async login(dto: LoginDto, client: ClientContext): Promise<TokenResponseDto> {
    const user = await this.authRepository.findLoginUser(
      dto.username.trim().toLowerCase(),
    );
    if (!user) {
      // Spend the same time as a real check so timing does not reveal unknown usernames or emails.
      await this.passwordHasher.verifyUnknownUser(dto.password);
      return this.rejectLogin(client);
    }

    const passwordIsValid = await this.passwordHasher.verify(
      user.passwordHash,
      dto.password,
    );
    if (user.status !== "ACTIVE") {
      return this.rejectLogin(client, user.id);
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      // Same answer for a right or wrong password, so a lock cannot be used to test passwords.
      return this.rejectLogin(
        client,
        user.id,
        accountLockedException(user.lockedUntil),
      );
    }
    if (!passwordIsValid) {
      await this.authRepository.recordFailedLogin(
        user.id,
        LOGIN_LOCK_THRESHOLD,
        LOGIN_LOCK_MS,
      );
      return this.rejectLogin(client, user.id);
    }

    const tokens = await this.startSession({
      userId: user.id,
      passwordHash: user.passwordHash,
      session: { ...client, deviceName: dto.deviceName },
      eventType: "auth.login.succeeded",
    });
    if (!tokens) {
      return this.rejectLogin(client, user.id);
    }
    return loginTransformer(tokens.accessToken, tokens.refreshToken);
  }

  /**
   * Creates a session for a user whose identity was just verified. Returns null when the account
   * was locked, disabled, or given a new password in the meantime.
   */
  async startSession(input: {
    userId: string;
    passwordHash?: string;
    session: SessionContext;
    eventType: string;
  }): Promise<{ accessToken: string; refreshToken: string } | null> {
    const familyId = randomUUID();
    const refreshToken = this.cryptoService.randomToken();
    const accessToken = await this.signAccessToken(input.userId, familyId);
    const issued = await this.authRepository.issueTokens({
      ...input,
      tokenHash: this.cryptoService.hash(refreshToken),
      familyId,
      expiresAt: refreshTokenExpiry(),
    });
    return issued ? { accessToken, refreshToken } : null;
  }

  async assertCurrentPassword(userId: string, password: string): Promise<void> {
    const user = await this.authRepository.findUserPassword(userId);
    if (
      !user ||
      !(await this.passwordHasher.verify(user.passwordHash, password))
    ) {
      throw new UnauthorizedException(
        ERROR_MESSAGES.AUTH.INVALID_CURRENT_PASSWORD,
      );
    }
  }

  async refresh(
    dto: RefreshTokenDto,
    client: ClientContext,
  ): Promise<TokenResponseDto> {
    const existing = await this.authRepository.findRefreshSession(
      this.cryptoService.hash(dto.refreshToken),
    );
    if (!existing) {
      throw new UnauthorizedException(
        ERROR_MESSAGES.AUTH.INVALID_REFRESH_TOKEN,
      );
    }

    const refreshToken = this.cryptoService.randomToken();
    const accessToken = await this.signAccessToken(
      existing.userId,
      existing.familyId,
    );
    const result = await this.authRepository.rotateRefreshSession({
      existing,
      nextId: randomUUID(),
      nextHash: this.cryptoService.hash(refreshToken),
      expiresAt: refreshTokenExpiry(),
      session: { ...client, deviceName: dto.deviceName },
    });
    if (result === "reused") {
      throw new UnauthorizedException(ERROR_MESSAGES.AUTH.REFRESH_TOKEN_REUSED);
    }
    if (result === "invalid") {
      throw new UnauthorizedException(
        ERROR_MESSAGES.AUTH.INVALID_REFRESH_TOKEN,
      );
    }
    return refreshTransformer(accessToken, refreshToken);
  }

  async logout(dto: LogoutDto, actor: ActorContext): Promise<void> {
    const revoked = await this.authRepository.logout(
      actor.userId,
      this.cryptoService.hash(dto.refreshToken),
    );
    if (revoked) {
      await this.auditService.record("auth.logout", {
        actorUserId: actor.userId,
        targetUserId: actor.userId,
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
      });
    }
  }

  async getCurrentUser(actor: ActorContext): Promise<CurrentUserResponseDto> {
    const user = await this.authRepository.findCurrentUser(actor.userId);
    if (!user) {
      throw new NotFoundException(ERROR_MESSAGES.USERS.NOT_FOUND);
    }
    return getCurrentUserTransformer(
      user,
      await this.rbacService.getPermissions(actor.userId),
    );
  }

  async updateCurrentUser(
    dto: UpdateCurrentUserDto,
    actor: ActorContext,
  ): Promise<CurrentUserResponseDto> {
    const user = await this.authRepository.updateCurrentUser(actor.userId, {
      theme: dto.theme,
    });
    if (!user) {
      throw new NotFoundException(ERROR_MESSAGES.USERS.NOT_FOUND);
    }
    return updateCurrentUserTransformer(
      user,
      await this.rbacService.getPermissions(actor.userId),
    );
  }

  async changePassword(
    dto: ChangePasswordDto,
    actor: ActorContext,
  ): Promise<void> {
    await this.assertCurrentPassword(actor.userId, dto.currentPassword);
    const passwordHash = await this.passwordHasher.hash(dto.newPassword);
    await this.authRepository.changePassword(actor.userId, passwordHash, {
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
    });
  }

  async forgotPassword(
    dto: ForgotPasswordDto,
    client: ClientContext,
  ): Promise<void> {
    if (!this.mailerService.isConfigured()) {
      throw new ServiceUnavailableException(
        ERROR_MESSAGES.AUTH.RESET_EMAIL_NOT_CONFIGURED,
      );
    }
    // Not awaited: response time must not reveal whether the account exists.
    void this.deliverPasswordReset(
      dto.email.trim().toLowerCase(),
      client,
    ).catch((error: unknown) => {
      this.logger.error(
        `Password reset processing failed: ${error instanceof Error ? error.name : "Unknown error"}`,
      );
    });
  }

  async resetPassword(
    dto: ResetPasswordDto,
    client: ClientContext,
  ): Promise<void> {
    const tokenHash = this.cryptoService.hash(dto.token);
    const user = await this.authRepository.findUserByValidResetToken(tokenHash);
    // Completing the reset checks the token again, so it can only be used once.
    const completed =
      user !== null &&
      (await this.authRepository.completePasswordReset({
        userId: user.id,
        tokenHash,
        passwordHash: await this.passwordHasher.hash(dto.newPassword),
        context: client,
      }));
    if (!completed) {
      throw new UnauthorizedException(ERROR_MESSAGES.AUTH.INVALID_RESET_TOKEN);
    }
  }

  private async deliverPasswordReset(
    email: string,
    client: ClientContext,
  ): Promise<void> {
    const user = await this.authRepository.findEligiblePasswordResetUser(email);
    if (!user?.email) {
      return;
    }

    const token = this.cryptoService.randomToken();
    const tokenHash = this.cryptoService.hash(token);
    const saved = await this.authRepository.savePasswordResetToken(
      user.id,
      tokenHash,
      new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      PASSWORD_RESET_COOLDOWN_MS,
    );
    if (!saved) {
      return;
    }

    let eventType = "auth.password_reset.requested";
    try {
      await this.mailerService.sendPasswordReset(user.email, token);
    } catch {
      await this.authRepository.clearPasswordResetToken(user.id, tokenHash);
      this.logger.error("Password reset email delivery failed");
      eventType = "auth.password_reset.delivery_failed";
    }
    await this.auditService.record(eventType, {
      targetUserId: user.id,
      ...client,
    });
  }

  private async rejectLogin(
    client: ClientContext,
    targetUserId?: string,
    exception: HttpException = new UnauthorizedException(
      ERROR_MESSAGES.AUTH.INVALID_CREDENTIALS,
    ),
  ): Promise<never> {
    await this.auditService.record("auth.login.failed", {
      targetUserId,
      ...client,
    });
    throw exception;
  }

  private signAccessToken(userId: string, familyId: string): Promise<string> {
    const claims: AccessTokenClaims = {
      sub: userId,
      sid: familyId,
      purpose: "access",
      jti: randomUUID(),
    };
    // The algorithm, issuer, and audience come from JwtModule in auth.module.ts.
    return this.jwtService.signAsync(claims, {
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    });
  }
}

function refreshTokenExpiry(): Date {
  return new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
}
