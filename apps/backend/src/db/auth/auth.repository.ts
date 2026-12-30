import { Injectable } from "@nestjs/common";
import { Prisma, RefreshToken, Theme } from "@prisma/client";
import { AuditContext } from "../../types/audit/audit.types";
import { SessionContext } from "../../types/auth/request-context.types";
import { AuditRepository } from "../audit/audit.repository";
import { PrismaService } from "../prisma/prisma.service";

const loginUserArgs = {
  select: {
    id: true,
    passwordHash: true,
    status: true,
    deletedAt: true,
    lockedUntil: true,
  },
} satisfies Prisma.UserFindFirstArgs;

const currentUserArgs = {
  select: { username: true, firstName: true, lastName: true, theme: true },
} satisfies Prisma.UserFindFirstArgs;

type LoginUser = Prisma.UserGetPayload<typeof loginUserArgs>;
export type CurrentUser = Prisma.UserGetPayload<typeof currentUserArgs>;

export type RefreshSession = RefreshToken;

@Injectable()
export class AuthRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditRepository,
  ) {}

  /** Takes a lowercase username or email. Usernames cannot contain "@", so the two never mix. */
  findLoginUser(usernameOrEmail: string): Promise<LoginUser | null> {
    return this.prisma.user.findFirst({
      where: {
        ...(usernameOrEmail.includes("@")
          ? { email: usernameOrEmail }
          : { username: usernameOrEmail }),
        deletedAt: null,
      },
      ...loginUserArgs,
    });
  }

  findCurrentUser(userId: string): Promise<CurrentUser | null> {
    return this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      ...currentUserArgs,
    });
  }

  /** Returns null when the user no longer exists. */
  async updateCurrentUser(
    userId: string,
    data: { theme: Theme },
  ): Promise<CurrentUser | null> {
    const [user] = await this.prisma.user.updateManyAndReturn({
      where: { id: userId, deletedAt: null },
      data: { theme: data.theme },
      ...currentUserArgs,
    });
    return user ?? null;
  }

  findRefreshSession(tokenHash: string): Promise<RefreshSession | null> {
    return this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });
  }

  async rotateRefreshSession(input: {
    existing: RefreshSession;
    nextId: string;
    nextHash: string;
    expiresAt: Date;
    session: SessionContext;
  }): Promise<"rotated" | "reused" | "invalid"> {
    const { existing, session } = input;
    const now = new Date();
    return this.prisma.$transaction(async (transaction) => {
      // Serialize with password and status changes so none can miss the rotated token.
      await this.lockUser(transaction, existing.userId);
      const user = await transaction.user.findUnique({
        where: { id: existing.userId },
        select: { status: true, deletedAt: true },
      });
      if (existing.revokedAt || existing.expiresAt <= now) {
        if (existing.revokedAt) {
          await transaction.refreshToken.updateMany({
            where: { familyId: existing.familyId, revokedAt: null },
            data: { revokedAt: now },
          });
          await this.audit.record(
            "auth.refresh.reuse_detected",
            {
              targetUserId: existing.userId,
              ipAddress: session.ipAddress,
              userAgent: session.userAgent,
              metadata: { familyId: existing.familyId },
            },
            transaction,
          );
          return "reused";
        }
        await transaction.refreshToken.updateMany({
          where: { id: existing.id, revokedAt: null },
          data: { revokedAt: now },
        });
        return "invalid";
      }

      if (user?.status !== "ACTIVE" || user.deletedAt) {
        await transaction.refreshToken.updateMany({
          where: { familyId: existing.familyId, revokedAt: null },
          data: { revokedAt: now },
        });
        return "invalid";
      }

      const claimed = await transaction.refreshToken.updateMany({
        where: { id: existing.id, revokedAt: null, expiresAt: { gt: now } },
        data: { revokedAt: now },
      });
      if (claimed.count !== 1) {
        await transaction.refreshToken.updateMany({
          where: { familyId: existing.familyId, revokedAt: null },
          data: { revokedAt: now },
        });
        await this.audit.record(
          "auth.refresh.reuse_detected",
          {
            targetUserId: existing.userId,
            ipAddress: session.ipAddress,
            userAgent: session.userAgent,
            metadata: { familyId: existing.familyId },
          },
          transaction,
        );
        return "reused";
      }

      await transaction.refreshToken.create({
        data: {
          id: input.nextId,
          userId: existing.userId,
          tokenHash: input.nextHash,
          familyId: existing.familyId,
          deviceName: session.deviceName?.slice(0, 120) ?? existing.deviceName,
          userAgent: session.userAgent?.slice(0, 512) ?? existing.userAgent,
          ipAddress: session.ipAddress?.slice(0, 45) ?? existing.ipAddress,
          expiresAt: input.expiresAt,
        },
      });
      await transaction.refreshToken.update({
        where: { id: existing.id },
        data: { replacedById: input.nextId },
      });
      await this.audit.record(
        "auth.token.refreshed",
        {
          actorUserId: existing.userId,
          targetUserId: existing.userId,
          ipAddress: session.ipAddress,
          userAgent: session.userAgent,
        },
        transaction,
      );
      return "rotated";
    });
  }

  async logout(userId: string, tokenHash: string): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      await this.lockUser(transaction, userId);
      const session = await transaction.refreshToken.findFirst({
        where: { userId, tokenHash },
        select: { familyId: true },
      });
      if (!session) {
        return false;
      }
      // Revoke the family: the presented token may already have been rotated.
      const result = await transaction.refreshToken.updateMany({
        where: { userId, familyId: session.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return result.count > 0;
    });
  }

  async findUserPassword(
    userId: string,
  ): Promise<{ id: string; passwordHash: string } | null> {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });
  }

  async changePassword(
    userId: string,
    passwordHash: string,
    context: AuditContext,
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await transaction.user.update({
        where: { id: userId },
        data: {
          passwordHash,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      await transaction.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.record(
        "auth.password.changed",
        {
          actorUserId: userId,
          targetUserId: userId,
          ...context,
        },
        transaction,
      );
    });
  }

  findEligiblePasswordResetUser(
    email: string,
  ): Promise<{ id: string; email: string | null } | null> {
    return this.prisma.user.findFirst({
      where: { email, status: "ACTIVE", deletedAt: null },
      select: { id: true, email: true },
    });
  }

  findUserByValidResetToken(tokenHash: string): Promise<{ id: string } | null> {
    return this.prisma.user.findFirst({
      where: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { gt: new Date() },
        status: "ACTIVE",
        deletedAt: null,
      },
      select: { id: true },
    });
  }

  async savePasswordResetToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
    cooldownMs: number,
  ): Promise<boolean> {
    // Every token has the same lifetime, so its expiry reveals when it was issued.
    const latestReplaceableExpiry = new Date(expiresAt.getTime() - cooldownMs);
    const result = await this.prisma.user.updateMany({
      where: {
        id: userId,
        status: "ACTIVE",
        deletedAt: null,
        OR: [
          { passwordResetExpiresAt: null },
          { passwordResetExpiresAt: { lte: latestReplaceableExpiry } },
        ],
      },
      data: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: expiresAt,
      },
    });
    return result.count === 1;
  }

  async clearPasswordResetToken(
    userId: string,
    tokenHash: string,
  ): Promise<void> {
    await this.prisma.user.updateMany({
      where: { id: userId, passwordResetTokenHash: tokenHash },
      data: { passwordResetTokenHash: null, passwordResetExpiresAt: null },
    });
  }

  async completePasswordReset(input: {
    userId: string;
    tokenHash: string;
    passwordHash: string;
    context: AuditContext;
  }): Promise<boolean> {
    const now = new Date();
    return this.prisma.$transaction(async (transaction) => {
      const result = await transaction.user.updateMany({
        where: {
          id: input.userId,
          passwordResetTokenHash: input.tokenHash,
          passwordResetExpiresAt: { gt: now },
          status: "ACTIVE",
          deletedAt: null,
        },
        data: {
          passwordHash: input.passwordHash,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      if (result.count !== 1) {
        return false;
      }
      await transaction.refreshToken.updateMany({
        where: { userId: input.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await this.audit.record(
        "auth.password_reset.completed",
        { targetUserId: input.userId, ...input.context },
        transaction,
      );
      return true;
    });
  }

  findActiveSessionUser(
    userId: string,
    familyId: string,
  ): Promise<{ id: string } | null> {
    return this.prisma.user.findFirst({
      where: {
        id: userId,
        status: "ACTIVE",
        deletedAt: null,
        refreshTokens: {
          some: { familyId, revokedAt: null, expiresAt: { gt: new Date() } },
        },
      },
      select: { id: true },
    });
  }

  /** Returns false when the account changed after the user was verified. */
  async issueTokens(input: {
    userId: string;
    /** The password that was verified. Leave out when the user proved who they are another way. */
    passwordHash?: string;
    tokenHash: string;
    familyId: string;
    expiresAt: Date;
    session: SessionContext;
    eventType: string;
  }): Promise<boolean> {
    // An undefined passwordHash (passkey login) leaves that condition out of the query.
    const now = new Date();
    return this.prisma.$transaction(async (transaction) => {
      const claimed = await transaction.user.updateMany({
        where: {
          id: input.userId,
          passwordHash: input.passwordHash,
          status: "ACTIVE",
          deletedAt: null,
          OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }],
        },
        data: { lastLoginAt: now, failedLoginAttempts: 0, lockedUntil: null },
      });
      if (claimed.count !== 1) {
        return false;
      }
      await transaction.refreshToken.create({
        data: {
          userId: input.userId,
          tokenHash: input.tokenHash,
          familyId: input.familyId,
          deviceName: input.session.deviceName?.slice(0, 120),
          userAgent: input.session.userAgent?.slice(0, 512),
          ipAddress: input.session.ipAddress?.slice(0, 45),
          expiresAt: input.expiresAt,
        },
      });
      await this.audit.record(
        input.eventType,
        {
          actorUserId: input.userId,
          targetUserId: input.userId,
          ipAddress: input.session.ipAddress,
          userAgent: input.session.userAgent,
        },
        transaction,
      );
      return true;
    });
  }

  async recordFailedLogin(
    userId: string,
    threshold: number,
    lockMs: number,
  ): Promise<void> {
    const now = new Date();
    // An expired lock starts a fresh set of attempts.
    await this.prisma.user.updateMany({
      where: { id: userId, lockedUntil: { lte: now } },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
    await this.prisma.user.updateMany({
      where: { id: userId, status: "ACTIVE", deletedAt: null },
      data: { failedLoginAttempts: { increment: 1 } },
    });
    await this.prisma.user.updateMany({
      where: {
        id: userId,
        failedLoginAttempts: { gte: threshold },
        OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }],
      },
      data: { lockedUntil: new Date(now.getTime() + lockMs) },
    });
  }
  private async lockUser(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    await transaction.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
  }
}
