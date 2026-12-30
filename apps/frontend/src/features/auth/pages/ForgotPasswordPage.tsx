import { useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { PageHeading } from '../../../components/ui/PageHeading';
import { TextField } from '../../../components/ui/TextField';
import { ROUTES } from '../../../config/routes';
import { useForm } from '../../../hooks/useForm';
import { ApiError } from '../../../lib/api-client';
import { authApi } from '../api/auth.api';
import { validateForgotPassword } from '../auth.validation';
import { AuthForm } from '../components/AuthForm';
import { TextLink } from '../components/TextLink';

export function ForgotPasswordPage() {
  const [isRequested, setIsRequested] = useState(false);
  const { field, handleSubmit, submitError, isSubmitting } = useForm({
    initialValues: { email: '' },
    validate: validateForgotPassword,
    onSubmit: async ({ email }) => {
      await requestReset(email.trim());
      setIsRequested(true);
    },
  });

  return (
    <div className="motion-safe:animate-enter">
      <PageHeading
        title="Reset your password"
        description="Enter the email address on your account and we’ll send you a reset link."
      />
      {isRequested ? (
        <div className="mt-8">
          {/* Must not say whether the account exists. */}
          <Alert tone="success">
            If that email belongs to an active account, a reset link is on its way. It works for one
            hour. No email? Check your spam folder or contact your administrator.
          </Alert>
        </div>
      ) : (
        <AuthForm
          onSubmit={handleSubmit}
          submitLabel="Send reset link"
          submittingLabel="Sending…"
          isSubmitting={isSubmitting}
          submitError={submitError}
        >
          <TextField {...field('email')} label="Email address" type="email" autoComplete="email" />
        </AuthForm>
      )}
      <p className="mt-5">
        <TextLink to={ROUTES.login}>Back to sign in</TextLink>
      </p>
    </div>
  );
}

async function requestReset(email: string): Promise<void> {
  try {
    await authApi.forgotPassword(email);
  } catch (error) {
    if (error instanceof ApiError && error.status === 503) {
      throw new ApiError(
        'Password reset by email is not available right now. Contact your administrator.',
        error.status,
      );
    }
    throw error;
  }
}
