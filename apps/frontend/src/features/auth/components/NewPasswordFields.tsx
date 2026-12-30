import type { TextFieldProps } from '../../../components/ui/TextField';
import { PasswordField } from '../../../components/ui/PasswordField';
import { PASSWORD_MIN_LENGTH } from '../../../lib/validation';
import type { NewPasswordValues } from '../auth.validation';

interface NewPasswordFieldsProps {
  field: (name: keyof NewPasswordValues) => Partial<TextFieldProps>;
}

/** The new password and its confirmation, used wherever a password is chosen. */
export function NewPasswordFields({ field }: NewPasswordFieldsProps) {
  return (
    <>
      <PasswordField
        {...field('newPassword')}
        label="New password"
        hint={`Use at least ${PASSWORD_MIN_LENGTH} characters`}
        autoComplete="new-password"
      />
      <PasswordField
        {...field('confirmPassword')}
        label="Confirm new password"
        autoComplete="new-password"
      />
    </>
  );
}
