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
  @ApiResult({ message: SUCCESS_MESSAGES.AUTH.LOGIN, type: TokenResponseDto })
  login(@Body() dto: LoginDto, @CurrentClient() client: ClientContext): Promise<TokenResponseDto> {
    return this.authService.login(dto, client);
  }

  @Post('refresh')
  @Throttle(AUTH_RATE_LIMITS.refresh)
  @Header('Cache-Control', 'no-store')
  @ApiResult({ message: SUCCESS_MESSAGES.AUTH.TOKENS_REFRESHED, type: TokenResponseDto })
  refresh(
    @Body() dto: RefreshTokenDto,
    @CurrentClient() client: ClientContext,
  ): Promise<TokenResponseDto> {
    return this.authService.refresh(dto, client);
  }

  @Post('logout')
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiResult({ message: SUCCESS_MESSAGES.AUTH.LOGOUT })
  logout(@Body() dto: LogoutDto, @CurrentActor() actor: ActorContext): Promise<void> {
    return this.authService.logout(dto, actor);
  }

  @Get('me')
  @Throttle(AUTH_RATE_LIMITS.currentUser)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiResult({ message: SUCCESS_MESSAGES.AUTH.CURRENT_USER, type: CurrentUserResponseDto })
  getCurrentUser(@CurrentActor() actor: ActorContext): Promise<CurrentUserResponseDto> {
    return this.authService.getCurrentUser(actor);
  }

  @Patch('me')
  @Throttle(AUTH_RATE_LIMITS.currentUser)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiResult({ message: SUCCESS_MESSAGES.AUTH.CURRENT_USER_UPDATED, type: CurrentUserResponseDto })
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
  @ApiResult({ message: SUCCESS_MESSAGES.AUTH.PASSWORD_CHANGED })
  changePassword(
    @Body() dto: ChangePasswordDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<void> {
    return this.authService.changePassword(dto, actor);
  }

  @Post('forgot-password')
  @Throttle(AUTH_RATE_LIMITS.forgotPassword)
  @ApiResult({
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
  @ApiResult({ message: SUCCESS_MESSAGES.AUTH.PASSWORD_RESET })
  resetPassword(
    @Body() dto: ResetPasswordDto,
    @CurrentClient() client: ClientContext,
  ): Promise<void> {
    return this.authService.resetPassword(dto, client);
  }
}
