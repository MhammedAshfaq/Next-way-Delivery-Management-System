import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ERROR_MESSAGES } from '../../../common/constants/messages.constants';
import { AuthRepository } from '../../../db/auth/auth.repository';
import { AccessTokenClaims, AuthenticatedRequest } from '../../../types/auth/auth.types';
import { JWT_AUDIENCE, JWT_ISSUER } from '../auth.constants';

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly authRepository: AuthRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const claims = await this.verifyToken(getBearerToken(request));
    const user = await this.authRepository.findActiveSessionUser(claims.sub, claims.sid);
    if (!user) {
      throw new UnauthorizedException(ERROR_MESSAGES.AUTH.INVALID_ACCESS_TOKEN);
    }

    request.user = { userId: user.id };
    return true;
  }

  private async verifyToken(token: string): Promise<{ sub: string; sid: string }> {
    let claims: Partial<AccessTokenClaims>;
    try {
      claims = await this.jwtService.verifyAsync<Partial<AccessTokenClaims>>(token, {
        algorithms: ['HS256'],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      });
    } catch {
      throw new UnauthorizedException(ERROR_MESSAGES.AUTH.INVALID_ACCESS_TOKEN);
    }
    if (!claims.sub || !claims.sid || claims.purpose !== 'access') {
      throw new UnauthorizedException(ERROR_MESSAGES.AUTH.INVALID_ACCESS_TOKEN);
    }
    return { sub: claims.sub, sid: claims.sid };
  }
}

function getBearerToken(request: AuthenticatedRequest): string {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) {
    throw new UnauthorizedException(ERROR_MESSAGES.AUTH.BEARER_TOKEN_REQUIRED);
  }
  return authorization.slice('Bearer '.length);
}
