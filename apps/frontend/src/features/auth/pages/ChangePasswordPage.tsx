import { useAppDispatch } from '../../../app/store';
import { PasswordField } from '../../../components/ui/PasswordField';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useForm } from '../../../hooks/useForm';
import { validateChangePassword } from '../auth.validation';
import { AuthForm } from '../components/AuthForm';
import { NewPasswordFields } from '../components/NewPasswordFields';
import { changePassword } from '../session/session.thunks';

/** Success ends the session, so RequireSession then shows the sign-in page with a message. */
export function ChangePasswordPage() {
  useDocumentTitle('Change password');
  const dispatch = useAppDispatch();
  const { field, handleSubmit, submitError, isSubmitting } = useForm({
    initialValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
    validate: validateChangePassword,
    onSubmit: ({ currentPassword, newPassword }) =>
      dispatch(changePassword({ currentPassword, newPassword })),
  });

  return (
    <div className="md:max-w-md motion-safe:animate-enter">
      <h2 className="sr-only">Change password</h2>
      <p className="text-pretty text-muted">
        You’ll be signed out on every device, then sign in with the new password.
      </p>
      <AuthForm
        onSubmit={handleSubmit}
        submitLabel="Change password"
        submittingLabel="Changing…"
        isSubmitting={isSubmitting}
        submitError={submitError}
      >
        <PasswordField
          {...field('currentPassword')}
          label="Current password"
          autoComplete="current-password"
        />
        <NewPasswordFields field={field} />
      </AuthForm>
    </div>
  );
}
