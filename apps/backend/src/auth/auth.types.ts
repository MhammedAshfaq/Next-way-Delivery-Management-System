import { Request } from 'express';

export interface AuthJwtClaims {
  sub: string;
  /** Refresh token family; revoking the family invalidates the access token. */
  sid: string;
  purpose: 'access';
  jti?: string;
}

export interface AuthPrincipal {
  userId: string;
}

export interface AuthenticatedRequest extends Request {
  user: AuthPrincipal;
}
