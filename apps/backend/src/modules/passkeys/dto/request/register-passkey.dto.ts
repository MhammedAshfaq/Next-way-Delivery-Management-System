import { ApiProperty } from '@nestjs/swagger';
import type { RegistrationResponseJSON } from '@simplewebauthn/server';
import { IsObject, IsString, Matches, MaxLength } from 'class-validator';
import { ERROR_MESSAGES } from '../../../../common/constants/messages.constants';
import { PASSKEY_NAME_MAX_LENGTH } from '../../passkeys.constants';

export class RegisterPasskeyDto {
  @ApiProperty({ example: 'My iPhone', maxLength: PASSKEY_NAME_MAX_LENGTH })
  @IsString()
  @Matches(/\S/, { message: ERROR_MESSAGES.PASSKEYS.NAME_BLANK })
  @MaxLength(PASSKEY_NAME_MAX_LENGTH)
  name!: string;

  // Only checked for being an object here: SimpleWebAuthn validates its contents.
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'The credential returned by `navigator.credentials.create()`, as JSON.',
  })
  @IsObject()
  response!: RegistrationResponseJSON;
}
