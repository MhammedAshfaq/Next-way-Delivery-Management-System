import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/server';
import type { PasskeySummary } from '../../db/passkeys/passkeys.repository';
import {
  PasskeyLoginOptionsResponseDto,
  PasskeyRegistrationOptionsResponseDto,
} from '../../modules/passkeys/dto/response/passkey-options-response.dto';
import { PasskeyResponseDto } from '../../modules/passkeys/dto/response/passkey-response.dto';

export function loginOptionsTransformer(
  options: PublicKeyCredentialRequestOptionsJSON,
): PasskeyLoginOptionsResponseDto {
  return { options };
}

export function registrationOptionsTransformer(
  options: PublicKeyCredentialCreationOptionsJSON,
): PasskeyRegistrationOptionsResponseDto {
  return { options };
}

export function registerPasskeyTransformer(passkey: PasskeySummary): PasskeyResponseDto {
  return mapPasskey(passkey);
}

export function listPasskeysTransformer(passkeys: PasskeySummary[]): PasskeyResponseDto[] {
  return passkeys.map(mapPasskey);
}

function mapPasskey(passkey: PasskeySummary): PasskeyResponseDto {
  return {
    id: passkey.id,
    name: passkey.name,
    createdAt: passkey.createdAt,
    lastUsedAt: passkey.lastUsedAt,
  };
}
