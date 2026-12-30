import { ACCESS_TOKEN_TTL_SECONDS } from '../../modules/auth/auth.constants';
import { TokenResponseDto } from '../../modules/auth/dto/response/token-response.dto';

export function loginTransformer(accessToken: string, refreshToken: string): TokenResponseDto {
  return mapTokens(accessToken, refreshToken);
}

export function passkeyLoginTransformer(
  accessToken: string,
  refreshToken: string,
): TokenResponseDto {
  return mapTokens(accessToken, refreshToken);
}

export function refreshTransformer(accessToken: string, refreshToken: string): TokenResponseDto {
  return mapTokens(accessToken, refreshToken);
}

function mapTokens(accessToken: string, refreshToken: string): TokenResponseDto {
  return {
    accessToken,
    refreshToken,
    tokenType: 'Bearer',
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  };
}
