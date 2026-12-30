import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditContext } from '../../types/audit/audit.types';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditRepository {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    eventType: string,
    context: AuditContext = {},
    transaction?: Prisma.TransactionClient,
  ): Promise<void> {
    const database = transaction ?? this.prisma;
    await database.auditLog.create({
      data: {
        eventType,
        actorUserId: context.actorUserId,
        targetUserId: context.targetUserId,
        ipAddress: context.ipAddress?.slice(0, 45),
        userAgent: context.userAgent?.slice(0, 512),
        metadata: context.metadata,
      },
    });
  }
}
