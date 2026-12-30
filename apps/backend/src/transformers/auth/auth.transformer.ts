import { CurrentUser } from '../../db/auth/auth.repository';
import { ACCESS_TOKEN_TTL_SECONDS } from '../../modules/auth/auth.constants';
import { CurrentUserResponseDto } from '../../modules/auth/dto/response/current-user-response.dto';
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

export function getCurrentUserTransformer(
  user: CurrentUser,
  permissions: string[],
): CurrentUserResponseDto {
  return mapCurrentUser(user, permissions);
}

export function updateCurrentUserTransformer(
  user: CurrentUser,
  permissions: string[],
): CurrentUserResponseDto {
  return mapCurrentUser(user, permissions);
}

function mapCurrentUser(user: CurrentUser, permissions: string[]): CurrentUserResponseDto {
  return {
    username: user.username,
    firstName: user.firstName,
    lastName: user.lastName,
    theme: user.theme,
    permissions,
  };
}

function mapTokens(accessToken: string, refreshToken: string): TokenResponseDto {
  return {
    accessToken,
    refreshToken,
    tokenType: 'Bearer',
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  };
}
