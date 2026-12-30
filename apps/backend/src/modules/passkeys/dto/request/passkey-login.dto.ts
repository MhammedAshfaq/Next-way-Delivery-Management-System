import { ApiProperty } from '@nestjs/swagger';
import type { AuthenticationResponseJSON } from '@simplewebauthn/server';
import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class PasskeyLoginDto {
  // Only checked for being an object here: SimpleWebAuthn validates its contents.
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'The credential returned by `navigator.credentials.get()`, as JSON.',
  })
  @IsObject()
  response!: AuthenticationResponseJSON;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  deviceName?: string;
}
