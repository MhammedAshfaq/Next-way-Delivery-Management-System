import {
  type AuthenticationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';
import { UserFacingError } from '../../../lib/api-client';

/** Asks the device to sign in with a passkey, and explains in plain words when it does not. */
export async function requestPasskey(
  optionsJSON: PublicKeyCredentialRequestOptionsJSON,
): Promise<AuthenticationResponseJSON> {
  try {
    return await startAuthentication({ optionsJSON });
  } catch (error) {
    // Browsers report "cancelled", "timed out", and "no passkey here" as the same error.
    throw new UserFacingError(
      isNamed(error, 'NotAllowedError')
        ? 'No passkey was used. Try again, or sign in with your password.'
        : 'Your device could not use a passkey. Sign in with your password.',
    );
  }
}

/** Asks the device to create a passkey, and explains in plain words when it does not. */
export async function createPasskey(
  optionsJSON: PublicKeyCredentialCreationOptionsJSON,
): Promise<RegistrationResponseJSON> {
  try {
    return await startRegistration({ optionsJSON });
  } catch (error) {
    if (isNamed(error, 'InvalidStateError')) {
      throw new UserFacingError('This device already has a passkey for your account.');
    }
    throw new UserFacingError(
      isNamed(error, 'NotAllowedError')
        ? 'The passkey was not added. Try again and confirm on your device.'
        : 'Your device could not create a passkey. Check that it has a screen lock, or use another device.',
    );
  }
}

function isNamed(error: unknown, name: string): boolean {
  return error instanceof Error && error.name === name;
}
