import {
  type AuthenticationResponseJSON,
  browserSupportsWebAuthnAutofill,
  startAuthentication,
  WebAuthnAbortService,
} from '@simplewebauthn/browser';
import { useCallback, useEffect, useState } from 'react';
import { useAppDispatch } from '../../../app/store';
import { getErrorMessage } from '../../../lib/api-client';
import { passkeysApi } from '../api/passkeys.api';
import { loginWithPasskey } from '../session/session.thunks';
import { requestPasskey } from './ceremonies';

/** The server accepts a login challenge for ten minutes, so an open page fetches a new one sooner. */
const OFFER_LIFETIME_MS = 9 * 60 * 1000;

/**
 * Passkey sign-in, offered in two ways: in the browser's suggestions when the username field is
 * clicked, and through `signIn` for a button. A device allows one request at a time, so the
 * suggestions pause while the button is in use.
 */
export function usePasskeyLogin() {
  const dispatch = useAppDispatch();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offerNumber, setOfferNumber] = useState(0);
  const [isOffering, setIsOffering] = useState(true);

  const attempt = useCallback(
    async (getResponse: () => Promise<AuthenticationResponseJSON>): Promise<boolean> => {
      setError(null);
      setIsSigningIn(true);
      try {
        await dispatch(loginWithPasskey(await getResponse()));
        return true;
      } catch (failure) {
        setError(getErrorMessage(failure));
        return false;
      } finally {
        setIsSigningIn(false);
      }
    },
    [dispatch],
  );

  useEffect(() => {
    if (isSigningIn || !isOffering) {
      return;
    }
    const controller = new AbortController();
    const renewal = setTimeout(() => setOfferNumber((current) => current + 1), OFFER_LIFETIME_MS);

    async function offerInSuggestions(): Promise<void> {
      let response: AuthenticationResponseJSON;
      try {
        if (!(await browserSupportsWebAuthnAutofill())) {
          return;
        }
        const optionsJSON = await passkeysApi.loginOptions(controller.signal);
        if (controller.signal.aborted) {
          return;
        }
        // Waits, without showing anything, until the user picks a passkey from the suggestions.
        response = await startAuthentication({ optionsJSON, useBrowserAutofill: true });
      } catch {
        // Only a convenience: the button and the password still work, and report their own errors.
        return;
      }
      if (!controller.signal.aborted && !(await attempt(() => Promise.resolve(response)))) {
        // Some password managers answer without asking, which would repeat a refused login forever.
        setIsOffering(false);
      }
    }

    void offerInSuggestions();
    return () => {
      controller.abort();
      clearTimeout(renewal);
      WebAuthnAbortService.cancelCeremony();
    };
  }, [attempt, isOffering, isSigningIn, offerNumber]);

  const signIn = useCallback(
    () => attempt(async () => requestPasskey(await passkeysApi.loginOptions())),
    [attempt],
  );
  const clearError = useCallback(() => setError(null), []);

  return { signIn, isSigningIn, error, clearError };
}
