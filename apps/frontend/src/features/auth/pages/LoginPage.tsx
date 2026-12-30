import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { PageHeading } from '../../../components/ui/PageHeading';
import { PasswordField } from '../../../components/ui/PasswordField';
import { TextField } from '../../../components/ui/TextField';
import { ROUTES } from '../../../config/routes';
import { useForm } from '../../../hooks/useForm';
import { validateLogin } from '../auth.validation';
import { AuthForm } from '../components/AuthForm';
import { TextLink } from '../components/TextLink';
import { usePasskeyLogin } from '../passkeys/usePasskeyLogin';
import { selectSessionEndReason, type SessionEndReason } from '../session/session.slice';
import { login } from '../session/session.thunks';

/** Nothing is said after a deliberate sign-out: reaching this page already shows that it worked. */
const END_NOTICES: Record<
  Exclude<SessionEndReason, 'loggedOut'>,
  { tone: 'info' | 'success'; text: string }
> = {
  expired: { tone: 'info', text: 'Your session has ended. Sign in again to continue.' },
  passwordChanged: { tone: 'success', text: 'Password changed. Sign in with your new password.' },
  passwordReset: { tone: 'success', text: 'Password reset. Sign in with your new password.' },
};

/** One sign-in for every role. GuestOnly opens the next page once the session starts. */
export function LoginPage() {
  const dispatch = useAppDispatch();
  const endReason = useAppSelector(selectSessionEndReason);
  const notice = endReason && endReason !== 'loggedOut' ? END_NOTICES[endReason] : null;
  const { field, handleSubmit, submitError, isSubmitting } = useForm({
    initialValues: { username: '', password: '' },
    validate: validateLogin,
    onSubmit: ({ username, password }) =>
      dispatch(login({ username: username.trim(), password })),
  });
  const passkey = usePasskeyLogin();

  return (
    <div className="motion-safe:animate-enter">
      <PageHeading title="Sign in" description="Use the username your administrator gave you." />
      <AuthForm
        onSubmit={(event) => {
          passkey.clearError();
          return handleSubmit(event);
        }}
        submitLabel="Sign in"
        submittingLabel="Signing in…"
        isSubmitting={isSubmitting}
        submitError={passkey.error ?? submitError}
        notice={notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
      >
        <TextField
          {...field('username')}
          label="Username"
          // "webauthn" makes the browser list passkeys with its suggestions for this field.
          autoComplete="username webauthn"
          autoCapitalize="none"
          spellCheck={false}
        />
        <PasswordField {...field('password')} label="Password" autoComplete="current-password" />
      </AuthForm>
      {browserSupportsWebAuthn() && (
        <Button
          variant="secondary"
          onClick={() => void passkey.signIn()}
          isLoading={passkey.isSigningIn}
          loadingLabel="Waiting for your device…"
          disabled={isSubmitting}
          className="mt-3 min-h-12 w-full"
        >
          Sign in with a passkey
        </Button>
      )}
      <p className="mt-5">
        <TextLink to={ROUTES.forgotPassword}>Forgot your password?</TextLink>
      </p>
    </div>
  );
}
