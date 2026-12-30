import type { Request } from 'express';

export interface AccessTokenClaims {
  sub: string;
  /** Refresh token family; revoking the family invalidates the access token. */
  sid: string;
  purpose: 'access';
  jti: string;
}

export interface AuthenticatedRequest extends Request {
  user: { userId: string };
}
