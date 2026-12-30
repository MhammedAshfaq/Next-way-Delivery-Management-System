import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { SUCCESS_MESSAGES } from '../../common/constants/messages.constants';
import { CurrentActor, CurrentClient } from '../../common/decorators/request-context.decorator';
import { ApiResult } from '../../common/response/api-result.decorator';
import { ActorContext, ClientContext } from '../../types/auth/request-context.types';
import { TokenResponseDto } from '../auth/dto/response/token-response.dto';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { PasskeyLoginDto } from './dto/request/passkey-login.dto';
import { PasskeyRegistrationOptionsDto } from './dto/request/passkey-registration-options.dto';
import { RegisterPasskeyDto } from './dto/request/register-passkey.dto';
import {
  PasskeyLoginOptionsResponseDto,
  PasskeyRegistrationOptionsResponseDto,
} from './dto/response/passkey-options-response.dto';
import { PasskeyResponseDto } from './dto/response/passkey-response.dto';
import { PASSKEY_RATE_LIMITS } from './passkeys.constants';
import { PasskeysService } from './passkeys.service';

/** Users manage only their own passkeys, so signing in is the only permission needed. */
@ApiTags('passkeys')
@Controller('auth/passkeys')
@UseGuards(ThrottlerGuard)
export class PasskeysController {
  constructor(private readonly passkeysService: PasskeysService) {}

  @Post('login/options')
  @Throttle(PASSKEY_RATE_LIMITS.loginOptions)
  @Header('Cache-Control', 'no-store')
  @ApiResult({
    summary: 'Start signing in with a passkey',
    description:
      'Step 1 of 2. Returns a one-time challenge, valid for 10 minutes, that the browser signs with the user’s fingerprint, face, or device PIN.',
    message: SUCCESS_MESSAGES.PASSKEYS.LOGIN_OPTIONS,
    type: PasskeyLoginOptionsResponseDto,
  })
  loginOptions(): Promise<PasskeyLoginOptionsResponseDto> {
    return this.passkeysService.loginOptions();
  }

  @Post('login')
  @Throttle(PASSKEY_RATE_LIMITS.login)
  @Header('Cache-Control', 'no-store')
  @ApiResult({
    summary: 'Finish signing in with a passkey',
    description:
      'Step 2 of 2. Checks the challenge signed by the browser and returns the same tokens as a password sign-in.',
    message: SUCCESS_MESSAGES.AUTH.LOGIN,
    type: TokenResponseDto,
  })
  login(
    @Body() dto: PasskeyLoginDto,
    @CurrentClient() client: ClientContext,
  ): Promise<TokenResponseDto> {
    return this.passkeysService.login(dto, client);
  }

  @Post('registration/options')
  @Throttle(PASSKEY_RATE_LIMITS.registrationOptions)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @Header('Cache-Control', 'no-store')
  @ApiResult({
    summary: 'Start adding a passkey to the signed-in user',
    description:
      'Step 1 of 2. Checks the current password and returns what the browser needs to create the passkey, valid for 5 minutes.',
    message: SUCCESS_MESSAGES.PASSKEYS.REGISTRATION_OPTIONS,
    type: PasskeyRegistrationOptionsResponseDto,
  })
  registrationOptions(
    @Body() dto: PasskeyRegistrationOptionsDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<PasskeyRegistrationOptionsResponseDto> {
    return this.passkeysService.registrationOptions(dto, actor);
  }

  @Post()
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiResult({
    summary: 'Finish adding a passkey',
    description: 'Step 2 of 2. Checks the passkey the browser created and saves it under a name.',
    status: HttpStatus.CREATED,
    message: SUCCESS_MESSAGES.PASSKEYS.REGISTERED,
    type: PasskeyResponseDto,
  })
  register(
    @Body() dto: RegisterPasskeyDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<PasskeyResponseDto> {
    return this.passkeysService.register(dto, actor);
  }

  @Get()
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiResult({
    summary: 'List the signed-in user’s passkeys',
    message: SUCCESS_MESSAGES.PASSKEYS.LISTED,
    type: PasskeyResponseDto,
    isArray: true,
  })
  list(@CurrentActor() actor: ActorContext): Promise<PasskeyResponseDto[]> {
    return this.passkeysService.list(actor);
  }

  @Delete(':id')
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiResult({
    summary: 'Remove one of the signed-in user’s passkeys',
    description: 'It can no longer be used to sign in. Existing sessions continue.',
    message: SUCCESS_MESSAGES.PASSKEYS.REMOVED,
  })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentActor() actor: ActorContext,
  ): Promise<void> {
    return this.passkeysService.remove(id, actor);
  }
}
