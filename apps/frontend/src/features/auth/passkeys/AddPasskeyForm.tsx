import { useAppDispatch } from '../../../app/store';
import { PasswordField } from '../../../components/ui/PasswordField';
import { TextField } from '../../../components/ui/TextField';
import { useForm } from '../../../hooks/useForm';
import { type Passkey, passkeysApi } from '../api/passkeys.api';
import { validateAddPasskey } from '../auth.validation';
import { AuthForm } from '../components/AuthForm';
import { withAccessToken } from '../session/session.thunks';
import { createPasskey } from './ceremonies';

interface AddPasskeyFormProps {
  onAdded: (passkey: Passkey) => void;
}

export function AddPasskeyForm({ onAdded }: AddPasskeyFormProps) {
  const dispatch = useAppDispatch();
  const { field, handleSubmit, submitError, isSubmitting } = useForm({
    initialValues: { name: '', currentPassword: '' },
    validate: validateAddPasskey,
    onSubmit: async ({ name, currentPassword }) => {
      const options = await dispatch(
        withAccessToken((token) => passkeysApi.registrationOptions(currentPassword, token)),
      );
      const response = await createPasskey(options);
      onAdded(
        await dispatch(
          withAccessToken((token) => passkeysApi.register(name.trim(), response, token)),
        ),
      );
    },
  });

  return (
    <AuthForm
      onSubmit={handleSubmit}
      submitLabel="Add passkey"
      submittingLabel="Waiting for your device…"
      isSubmitting={isSubmitting}
      submitError={submitError}
    >
      <TextField
        {...field('name')}
        label="Passkey name"
        hint="Such as My iPhone or Office laptop"
        autoComplete="off"
      />
      <PasswordField
        {...field('currentPassword')}
        label="Current password"
        autoComplete="current-password"
      />
    </AuthForm>
  );
}
