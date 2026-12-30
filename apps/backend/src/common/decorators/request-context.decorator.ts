import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedRequest } from '../../types/auth/auth.types';
import type { ActorContext, ClientContext } from '../../types/auth/request-context.types';

/** Injects the caller's IP address and user agent. Use on public endpoints. */
export const CurrentClient = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ClientContext =>
    toClientContext(context.switchToHttp().getRequest<Request>()),
);

/** Injects the signed-in user with their client details. Requires AccessTokenGuard. */
export const CurrentActor = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ActorContext => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    return { userId: request.user.userId, ...toClientContext(request) };
  },
);

function toClientContext(request: Request): ClientContext {
  return { ipAddress: request.ip, userAgent: request.headers['user-agent'] };
}
