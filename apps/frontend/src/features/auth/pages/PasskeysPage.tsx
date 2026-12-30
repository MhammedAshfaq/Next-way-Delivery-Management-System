import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { useEffect, useState } from 'react';
import { useAppDispatch } from '../../../app/store';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { Spinner } from '../../../components/ui/Spinner';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { getErrorMessage } from '../../../lib/api-client';
import { type Passkey, passkeysApi } from '../api/passkeys.api';
import { AddPasskeyForm } from '../passkeys/AddPasskeyForm';
import { PasskeyItem } from '../passkeys/PasskeyItem';
import { withAccessToken } from '../session/session.thunks';

export function PasskeysPage() {
  useDocumentTitle('Passkeys');
  const dispatch = useAppDispatch();
  const [passkeys, setPasskeys] = useState<Passkey[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  // A new key gives an empty form after each passkey that is added.
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    dispatch(withAccessToken((token) => passkeysApi.list(token, controller.signal))).then(
      setPasskeys,
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setLoadError(getErrorMessage(error));
        }
      },
    );
    return () => controller.abort();
  }, [dispatch, loadAttempt]);

  function retryLoading(): void {
    setLoadError(null);
    setLoadAttempt((current) => current + 1);
  }

  function handleAdded(passkey: Passkey): void {
    setPasskeys((current) => [passkey, ...(current ?? [])]);
    setFormKey((current) => current + 1);
    setNotice(`${passkey.name} is ready. Next time, choose “Sign in with a passkey”.`);
  }

  function handleRemoved(passkey: Passkey): void {
    setPasskeys((current) => current?.filter(({ id }) => id !== passkey.id) ?? null);
    setNotice(
      `${passkey.name} can no longer sign in. You can also delete it from your device’s passwords.`,
    );
  }

  return (
    <div className="motion-safe:animate-enter">
      <p className="text-pretty text-muted">
        Sign in with Face ID, your fingerprint, or your device’s screen lock instead of a password.
      </p>
      {notice && (
        <div className="mt-6">
          <Alert tone="success">{notice}</Alert>
        </div>
      )}
      <div className="mt-8 grid gap-x-12 gap-y-10 xl:grid-cols-2">
        <section aria-labelledby="your-passkeys">
          <h2 id="your-passkeys" className="text-xl font-bold text-ink">
            Your passkeys
          </h2>
          <div className="mt-4">
            {loadError ? (
              <div className="space-y-4">
                <Alert tone="error">{loadError}</Alert>
                <Button variant="secondary" onClick={retryLoading}>
                  Try again
                </Button>
              </div>
            ) : passkeys === null ? (
              <p className="flex items-center gap-3 text-muted">
                <Spinner />
                Loading your passkeys…
              </p>
            ) : passkeys.length === 0 ? (
              <p className="text-muted">You have no passkeys yet. Add one for this device.</p>
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {passkeys.map((passkey) => (
                  <PasskeyItem key={passkey.id} passkey={passkey} onRemoved={handleRemoved} />
                ))}
              </ul>
            )}
          </div>
        </section>
        <section aria-labelledby="add-passkey" className="md:max-w-md xl:max-w-none">
          <h2 id="add-passkey" className="text-xl font-bold text-ink">
            Add a passkey
          </h2>
          {browserSupportsWebAuthn() ? (
            <>
              <p className="mt-2 text-muted">
                Only add one on a device that belongs to you. Your password keeps working too.
              </p>
              <AddPasskeyForm key={formKey} onAdded={handleAdded} />
            </>
          ) : (
            <p className="mt-2 text-muted">
              This browser does not support passkeys. Open this page in an up-to-date browser.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
