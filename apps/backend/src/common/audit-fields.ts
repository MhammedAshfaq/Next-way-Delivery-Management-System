import { ActorContext, ClientContext } from '../types/auth/request-context.types';

/** Splits the signed-in user into the fields that repositories write to the audit log. */
export function toAuditFields(actor: ActorContext): { actorId: string; context: ClientContext } {
  return {
    actorId: actor.userId,
    context: { ipAddress: actor.ipAddress, userAgent: actor.userAgent },
  };
}
