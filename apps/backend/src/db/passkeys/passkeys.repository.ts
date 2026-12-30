import { Injectable } from "@nestjs/common";
import { PasskeyChallengePurpose, Prisma } from "@prisma/client";
import { AuditContext } from "../../types/audit/audit.types";
import { AuditRepository } from "../audit/audit.repository";
import { PrismaService } from "../prisma/prisma.service";
import { withUniqueConstraintTranslation } from "../repository-errors";

const passkeySummaryArgs = {
  select: { id: true, name: true, createdAt: true, lastUsedAt: true },
} satisfies Prisma.PasskeyDefaultArgs;

const loginPasskeyArgs = {
  select: {
    id: true,
    userId: true,
    credentialId: true,
    publicKey: true,
    counter: true,
    user: { select: { status: true, lockedUntil: true } },
  },
} satisfies Prisma.PasskeyDefaultArgs;

const registrationUserArgs = {
  select: {
    username: true,
    firstName: true,
    lastName: true,
    passkeys: { select: { credentialId: true, transports: true } },
  },
} satisfies Prisma.UserDefaultArgs;

export type PasskeySummary = Prisma.PasskeyGetPayload<
  typeof passkeySummaryArgs
>;
export type LoginPasskey = Prisma.PasskeyGetPayload<typeof loginPasskeyArgs>;
type RegistrationUser = Prisma.UserGetPayload<typeof registrationUserArgs>;

@Injectable()
export class PasskeysRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditRepository,
  ) {}

  async saveChallenge(input: {
    challenge: string;
    purpose: PasskeyChallengePurpose;
    expiresAt: Date;
    userId?: string;
  }): Promise<void> {
    // Most login challenges are never used, so each new one clears out those that expired.
    await this.prisma.passkeyChallenge.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
    await this.prisma.passkeyChallenge.create({ data: input });
  }

  /** Returns false when the challenge is unknown, expired, already used, or for someone else. */
  async consumeChallenge(
    challenge: string,
    purpose: PasskeyChallengePurpose,
    userId: string | null,
  ): Promise<boolean> {
    const result = await this.prisma.passkeyChallenge.deleteMany({
      where: { challenge, purpose, userId, expiresAt: { gt: new Date() } },
    });
    return result.count === 1;
  }

  findRegistrationUser(userId: string): Promise<RegistrationUser | null> {
    return this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      ...registrationUserArgs,
    });
  }

  findForLogin(credentialId: string): Promise<LoginPasskey | null> {
    return this.prisma.passkey.findFirst({
      where: { credentialId, user: { deletedAt: null } },
      ...loginPasskeyArgs,
    });
  }

  /** Returns false when the passkey was removed or used by another login in the meantime. */
  async recordUse(
    id: string,
    previousCounter: bigint,
    counter: number,
  ): Promise<boolean> {
    const result = await this.prisma.passkey.updateMany({
      where: { id, counter: previousCounter },
      data: { counter, lastUsedAt: new Date() },
    });
    return result.count === 1;
  }

  findManyByUser(userId: string): Promise<PasskeySummary[]> {
    return this.prisma.passkey.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      ...passkeySummaryArgs,
    });
  }

  create(
    data: {
      userId: string;
      credentialId: string;
      publicKey: Uint8Array<ArrayBuffer>;
      counter: number;
      transports: string[];
      name: string;
    },
    context: AuditContext,
  ): Promise<PasskeySummary> {
    return withUniqueConstraintTranslation(() =>
      this.prisma.$transaction(async (transaction) => {
        const passkey = await transaction.passkey.create({
          data,
          ...passkeySummaryArgs,
        });
        await this.audit.record(
          "auth.passkey.added",
          { ...context, metadata: { passkeyId: passkey.id } },
          transaction,
        );
        return passkey;
      }),
    );
  }

  async remove(
    id: string,
    userId: string,
    context: AuditContext,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const result = await transaction.passkey.deleteMany({
        where: { id, userId },
      });
      if (result.count !== 1) {
        return false;
      }
      await this.audit.record(
        "auth.passkey.removed",
        { ...context, metadata: { passkeyId: id } },
        transaction,
      );
      return true;
    });
  }
}
