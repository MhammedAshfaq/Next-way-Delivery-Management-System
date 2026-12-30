import { Body, Controller, Get, Header, HttpStatus, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { SUCCESS_MESSAGES } from '../../common/constants/messages.constants';
import { CurrentActor, CurrentClient } from '../../common/decorators/request-context.decorator';
import { ApiResult } from '../../common/response/api-result.decorator';
import { ActorContext, ClientContext } from '../../types/auth/request-context.types';
import { AUTH_RATE_LIMITS } from './auth.constants';
import { AuthService } from './auth.service';
import { ChangePasswordDto } from './dto/request/change-password.dto';
import { ForgotPasswordDto } from './dto/request/forgot-password.dto';
import { LoginDto } from './dto/request/login.dto';
import { LogoutDto } from './dto/request/logout.dto';
import { RefreshTokenDto } from './dto/request/refresh-token.dto';
import { ResetPasswordDto } from './dto/request/reset-password.dto';
import { UpdateCurrentUserDto } from './dto/request/update-current-user.dto';
import { CurrentUserResponseDto } from './dto/response/current-user-response.dto';
import { TokenResponseDto } from './dto/response/token-response.dto';
import { AccessTokenGuard } from './guards/access-token.guard';

@ApiTags('authentication')
@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Throttle(AUTH_RATE_LIMITS.login)
  @Header('Cache-Control', 'no-store')
  @ApiResult({
    summary: 'Sign in with a username or email and a password',
    description:
      'Returns an access token for calling the API and a refresh token for getting new ones. Put the username or the email address in `username`. Returns 423 when the account is locked after too many failed attempts.',
    message: SUCCESS_MESSAGES.AUTH.LOGIN,
    type: TokenResponseDto,
  })
  login(@Body() dto: LoginDto, @CurrentClient() client: ClientContext): Promise<TokenResponseDto> {
    return this.authService.login(dto, client);
  }

  @Post('refresh')
  @Throttle(AUTH_RATE_LIMITS.refresh)
  @Header('Cache-Control', 'no-store')
  @ApiResult({
    summary: 'Get new tokens without signing in again',
    description:
      'Use it when the access token has expired. Each refresh token works once and is replaced by the one returned. Using an old one again ends the session.',
    message: SUCCESS_MESSAGES.AUTH.TOKENS_REFRESHED,
    type: TokenResponseDto,
  })
  refresh(
    @Body() dto: RefreshTokenDto,
    @CurrentClient() client: ClientContext,
  ): Promise<TokenResponseDto> {
    return this.authService.refresh(dto, client);
  }

  @Post('logout')
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiResult({
    summary: 'Sign out of this session',
    description: 'The refresh token sent, and the access tokens of its session, stop working.',
    message: SUCCESS_MESSAGES.AUTH.LOGOUT,
  })
  logout(@Body() dto: LogoutDto, @CurrentActor() actor: ActorContext): Promise<void> {
    return this.authService.logout(dto, actor);
  }

  @Get('me')
  @Throttle(AUTH_RATE_LIMITS.currentUser)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiResult({
    summary: 'Get the signed-in user',
    description: 'Returns their name, theme, and permissions.',
    message: SUCCESS_MESSAGES.AUTH.CURRENT_USER,
    type: CurrentUserResponseDto,
  })
  getCurrentUser(@CurrentActor() actor: ActorContext): Promise<CurrentUserResponseDto> {
    return this.authService.getCurrentUser(actor);
  }

  @Patch('me')
  @Throttle(AUTH_RATE_LIMITS.currentUser)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiResult({
    summary: 'Change the signed-in user’s light or dark theme',
    message: SUCCESS_MESSAGES.AUTH.CURRENT_USER_UPDATED,
    type: CurrentUserResponseDto,
  })
  updateCurrentUser(
    @Body() dto: UpdateCurrentUserDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<CurrentUserResponseDto> {
    return this.authService.updateCurrentUser(dto, actor);
  }

  @Post('change-password')
  @Throttle(AUTH_RATE_LIMITS.changePassword)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiResult({
    summary: 'Change the signed-in user’s password',
    description: 'Needs the current password. Signs the user out everywhere.',
    message: SUCCESS_MESSAGES.AUTH.PASSWORD_CHANGED,
  })
  changePassword(
    @Body() dto: ChangePasswordDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<void> {
    return this.authService.changePassword(dto, actor);
  }

  @Post('forgot-password')
  @Throttle(AUTH_RATE_LIMITS.forgotPassword)
  @ApiResult({
    summary: 'Email a password reset link',
    description:
      'The answer is always the same, so it does not reveal whether the email address has an account.',
    status: HttpStatus.ACCEPTED,
    message: SUCCESS_MESSAGES.AUTH.PASSWORD_RESET_REQUESTED,
  })
  forgotPassword(
    @Body() dto: ForgotPasswordDto,
    @CurrentClient() client: ClientContext,
  ): Promise<void> {
    return this.authService.forgotPassword(dto, client);
  }

  @Post('reset-password')
  @Throttle(AUTH_RATE_LIMITS.resetPassword)
  @ApiResult({
    summary: 'Set a new password with the token from the reset email',
    description: 'Signs the user out everywhere.',
    message: SUCCESS_MESSAGES.AUTH.PASSWORD_RESET,
  })
  resetPassword(
    @Body() dto: ResetPasswordDto,
    @CurrentClient() client: ClientContext,
  ): Promise<void> {
    return this.authService.resetPassword(dto, client);
  }
}
