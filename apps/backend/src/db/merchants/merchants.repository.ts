import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditContext } from '../../types/audit/audit.types';
import { AuditRepository } from '../audit/audit.repository';
import { PrismaService } from '../prisma/prisma.service';
import { containsEachWord } from '../search-filter';

const merchantSelect = {
  id: true,
  merchantCode: true,
  name: true,
  phoneCountryCode: true,
  phoneNumber: true,
  address: true,
  country: true,
  taxNumber: true,
  autoAdjust: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.MerchantSelect;

export type MerchantRecord = Prisma.MerchantGetPayload<{ select: typeof merchantSelect }>;

interface MerchantFields {
  name: string;
  phoneCountryCode: string;
  phoneNumber: string;
  address: string;
  country: string;
  taxNumber: string | null;
  autoAdjust: boolean;
}

interface AuditedChange {
  actorId: string;
  context: AuditContext;
}

@Injectable()
export class MerchantsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditRepository,
  ) {}

  async create(input: AuditedChange & { data: MerchantFields }): Promise<MerchantRecord> {
    return this.prisma.$transaction(async (transaction) => {
      const merchant = await transaction.merchant.create({
        data: input.data,
        select: merchantSelect,
      });
      await this.record(transaction, 'merchants.created', input, { merchantId: merchant.id });
      return merchant;
    });
  }

  async list(input: {
    page: number;
    pageSize: number;
    search?: string;
  }): Promise<{ data: MerchantRecord[]; total: number }> {
    const { page, pageSize, search } = input;
    const where: Prisma.MerchantWhereInput = {
      deletedAt: null,
      AND: containsEachWord(search).map((matches) => ({
        OR: [{ merchantCode: matches }, { name: matches }],
      })),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.merchant.findMany({
        where,
        // The id keeps pages stable when two merchants were created at the same moment.
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: merchantSelect,
      }),
      this.prisma.merchant.count({ where }),
    ]);
    return { data, total };
  }

  findById(id: string): Promise<MerchantRecord | null> {
    return this.prisma.merchant.findFirst({
      where: { id, deletedAt: null },
      select: merchantSelect,
    });
  }

  /** Fields left undefined are unchanged. Returns null when the merchant does not exist. */
  async update(
    input: AuditedChange & { id: string; data: Partial<MerchantFields>; fields: string[] },
  ): Promise<MerchantRecord | null> {
    return this.prisma.$transaction(async (transaction) => {
      const [merchant] = await transaction.merchant.updateManyAndReturn({
        where: { id: input.id, deletedAt: null },
        data: input.data,
        select: merchantSelect,
      });
      if (!merchant) {
        return null;
      }
      await this.record(transaction, 'merchants.updated', input, {
        merchantId: input.id,
        fields: input.fields,
      });
      return merchant;
    });
  }

  /** Keeps the row, so consignments can still name their merchant. */
  async softDelete(input: AuditedChange & { id: string }): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.merchant.updateMany({
        where: { id: input.id, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (count === 0) {
        return false;
      }
      await this.record(transaction, 'merchants.deleted', input, { merchantId: input.id });
      return true;
    });
  }

  private record(
    transaction: Prisma.TransactionClient,
    event: string,
    { actorId, context }: AuditedChange,
    metadata: Prisma.InputJsonObject,
  ): Promise<void> {
    return this.audit.record(event, { actorUserId: actorId, ...context, metadata }, transaction);
  }
}
