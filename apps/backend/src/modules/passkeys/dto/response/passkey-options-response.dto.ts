import { ApiProperty } from '@nestjs/swagger';
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/server';

export class PasskeyLoginOptionsResponseDto {
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Options for `navigator.credentials.get()`, as JSON.',
  })
  options!: PublicKeyCredentialRequestOptionsJSON;
}

export class PasskeyRegistrationOptionsResponseDto {
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Options for `navigator.credentials.create()`, as JSON.',
  })
  options!: PublicKeyCredentialCreationOptionsJSON;
}
