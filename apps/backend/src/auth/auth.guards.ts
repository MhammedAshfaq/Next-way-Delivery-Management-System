import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthRepository } from '../db/auth/auth.repository';
import { AuthenticatedRequest } from './auth.types';
import { JWT_AUDIENCE, JWT_ISSUER } from './auth.constants';

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly repository: AuthRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const claims = await verifyAccessToken(request, this.jwt);
    const user = await this.repository.findActiveSessionUser(claims.sub, claims.sid);
    if (!user) {
      throw new UnauthorizedException('A valid access token is required');
    }

    request.user = { userId: user.id };
    return true;
  }
}

async function verifyAccessToken(
  request: AuthenticatedRequest,
  jwt: JwtService,
): Promise<{ sub: string; sid: string }> {
  const token = getBearerToken(request);
  try {
    const claims = await jwt.verifyAsync<{ sub: string; sid?: string; purpose: string }>(token, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
    if (!claims.sub || !claims.sid || claims.purpose !== 'access') {
      throw new UnauthorizedException('A valid token is required');
    }
    return { sub: claims.sub, sid: claims.sid };
  } catch {
    throw new UnauthorizedException('A valid token is required');
  }
}

function getBearerToken(request: AuthenticatedRequest): string {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) {
    throw new UnauthorizedException('A bearer token is required');
  }
  return authorization.slice('Bearer '.length);
}
