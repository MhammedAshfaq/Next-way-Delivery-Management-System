import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAppDispatch } from '../../../app/store';
import { Alert } from '../../../components/ui/Alert';
import { PageHeading } from '../../../components/ui/PageHeading';
import { ROUTES } from '../../../config/routes';
import { useForm } from '../../../hooks/useForm';
import { isResetTokenWellFormed, validateNewPassword } from '../auth.validation';
import { AuthForm } from '../components/AuthForm';
import { NewPasswordFields } from '../components/NewPasswordFields';
import { TextLink } from '../components/TextLink';
import { resetPassword } from '../session/session.thunks';

/** Opened from the emailed link, which ends in `?token=...`. */
export function ResetPasswordPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [token] = useState(() => searchParams.get('token') ?? '');
  const { field, handleSubmit, submitError, isSubmitting } = useForm({
    initialValues: { newPassword: '', confirmPassword: '' },
    validate: validateNewPassword,
    onSubmit: async ({ newPassword }) => {
      await dispatch(resetPassword({ token, newPassword }));
      await navigate(ROUTES.login, { replace: true });
    },
  });

  // Keep the token out of the address bar and browser history once it has been read.
  useEffect(() => {
    void navigate(ROUTES.resetPassword, { replace: true });
  }, [navigate]);

  return (
    <div className="motion-safe:animate-enter">
      <PageHeading
        title="Choose a new password"
        description="You’ll be signed out everywhere and can sign in with the new password."
      />
      {isResetTokenWellFormed(token) ? (
        <AuthForm
          onSubmit={handleSubmit}
          submitLabel="Reset password"
          submittingLabel="Resetting…"
          isSubmitting={isSubmitting}
          submitError={submitError}
        >
          <NewPasswordFields field={field} />
        </AuthForm>
      ) : (
        <div className="mt-8">
          <Alert tone="error">
            This reset link is incomplete. Open it again from your email, or request a new one.
          </Alert>
        </div>
      )}
      <p className="mt-5 flex flex-wrap gap-x-6">
        <TextLink to={ROUTES.forgotPassword}>Request a new link</TextLink>
        <TextLink to={ROUTES.login}>Back to sign in</TextLink>
      </p>
    </div>
  );
}
