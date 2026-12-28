import {
  Body,
  Controller,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AUTH_RATE_LIMITS } from './auth.constants';
import { AuthenticatedRequest } from './auth.types';
import { AccessTokenGuard } from './auth.guards';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  LogoutDto,
  RefreshDto,
  ResetPasswordDto,
} from './auth.dto';
import { AuthService } from './auth.service';

@ApiTags('authentication')
@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @Throttle(AUTH_RATE_LIMITS.login)
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Access and refresh tokens issued after valid credentials.' })
  login(
    @Body() body: LoginDto,
    @Req() request: AuthenticatedRequest,
    @Headers('user-agent') userAgent: string | undefined,
  ): Promise<unknown> {
    return this.auth.login(body.username, body.password, {
      ipAddress: request.ip,
      userAgent,
      deviceName: body.deviceName,
    });
  }

  @Post('refresh')
  @Throttle(AUTH_RATE_LIMITS.refresh)
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Refresh token rotated.' })
  refresh(
    @Body() body: RefreshDto,
    @Req() request: AuthenticatedRequest,
    @Headers('user-agent') userAgent: string | undefined,
  ): Promise<unknown> {
    return this.auth.refresh(body.refreshToken, {
      ipAddress: request.ip,
      userAgent,
      deviceName: body.deviceName,
    });
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOkResponse({ description: 'Current refresh session revoked.' })
  logout(
    @Body() body: LogoutDto,
    @Req() request: AuthenticatedRequest,
    @Headers('user-agent') userAgent: string | undefined,
  ): Promise<unknown> {
    return this.auth.logout(request.user.userId, body.refreshToken, {
      ipAddress: request.ip,
      userAgent,
    });
  }

  @Post('change-password')
  @Throttle(AUTH_RATE_LIMITS.changePassword)
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOkResponse({ description: 'Password changed and refresh sessions revoked.' })
  changePassword(
    @Body() body: ChangePasswordDto,
    @Req() request: AuthenticatedRequest,
    @Headers('user-agent') userAgent: string | undefined,
  ): Promise<unknown> {
    return this.auth.changePassword(
      request.user.userId,
      body.currentPassword,
      body.newPassword,
      { ipAddress: request.ip, userAgent },
    );
  }

  @Post('forgot-password')
  @Throttle(AUTH_RATE_LIMITS.forgotPassword)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({ description: 'Generic response to avoid account enumeration.' })
  forgotPassword(
    @Body() body: ForgotPasswordDto,
    @Req() request: AuthenticatedRequest,
    @Headers('user-agent') userAgent: string | undefined,
  ): Promise<unknown> {
    return this.auth.forgotPassword(body.email, {
      ipAddress: request.ip,
      userAgent,
    });
  }

  @Post('reset-password')
  @Throttle(AUTH_RATE_LIMITS.resetPassword)
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Password reset token consumed; refresh sessions revoked.' })
  resetPassword(
    @Body() body: ResetPasswordDto,
    @Req() request: AuthenticatedRequest,
    @Headers('user-agent') userAgent: string | undefined,
  ): Promise<unknown> {
    return this.auth.resetPassword(body.token, body.newPassword, {
      ipAddress: request.ip,
      userAgent,
    });
  }
}
