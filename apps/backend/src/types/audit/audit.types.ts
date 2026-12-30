import type { Prisma } from '@prisma/client';
import type { ClientContext } from '../auth/request-context.types';

/** Who did what to whom, and from where. */
export interface AuditContext extends ClientContext {
  actorUserId?: string;
  targetUserId?: string;
  metadata?: Prisma.InputJsonValue;
}
