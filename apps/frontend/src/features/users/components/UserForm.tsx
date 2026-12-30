import { useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { Button, ButtonLink } from '../../../components/ui/Button';
import { PasswordField } from '../../../components/ui/PasswordField';
import { PhoneField } from '../../../components/ui/PhoneField';
import { SelectField } from '../../../components/ui/SelectField';
import { TextField } from '../../../components/ui/TextField';
import { useForm } from '../../../hooks/useForm';
import { PASSWORD_MIN_LENGTH } from '../../../lib/validation';
import { SUB_ADMIN_ROLE_CODE } from '../access';
import type { AssignablePermission } from '../api/users.api';
import { type UserValues, validateNewUser, validateUserChanges } from '../users.validation';

interface UserFormProps {
  initialValues: UserValues;
  /** For a new user, who also gets a role, a username, and a first password. */
  roles?: { code: string; name: string }[];
  /** Offered only for a sub-admin. Every other role has fixed permissions. */
  permissions: AssignablePermission[];
  initialPermissionNames: string[];
  submitLabel: string;
  submittingLabel: string;
  cancelTo: string;
  onSubmit: (values: UserValues, permissionNames: string[]) => Promise<void>;
}

export function UserForm({
  initialValues,
  roles,
  permissions,
  initialPermissionNames,
  submitLabel,
  submittingLabel,
  cancelTo,
  onSubmit,
}: UserFormProps) {
  const [permissionNames, setPermissionNames] = useState(initialPermissionNames);
  const { values, field, setValue, handleSubmit, submitError, isSubmitting } = useForm({
    initialValues,
    validate: roles ? validateNewUser : validateUserChanges,
    onSubmit: (submitted) => onSubmit(submitted, permissionNames),
  });

  function togglePermission(name: string, isChecked: boolean): void {
    setPermissionNames((current) =>
      isChecked ? [...current, name] : current.filter((other) => other !== name),
    );
  }

  return (
    // noValidate: useForm shows its own messages instead of the browser's pop-ups.
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
      className="mt-6 rounded-lg border border-line bg-surface p-5 md:p-6"
    >
      <div className="grid items-start gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {roles && (
          <div className="sm:col-span-2 xl:col-span-1">
            <SelectField
              {...field('roleCode')}
              label="Role type"
              placeholder="Choose a role type"
              options={roles.map(({ code, name }) => ({ value: code, label: name }))}
            />
          </div>
        )}
        <TextField {...field('firstName')} label="First name" autoComplete="off" />
        <TextField {...field('lastName')} label="Last name" autoComplete="off" />
        {roles && (
          <>
            <TextField
              {...field('username')}
              label="Username"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
            />
            <PasswordField
              {...field('password')}
              label="First password"
              hint={`At least ${PASSWORD_MIN_LENGTH} characters. They can change it in Settings.`}
              autoComplete="new-password"
            />
          </>
        )}
        <PhoneField
          label="Mobile number"
          countryCode={values.mobileCountryCode}
          onCountryCodeChange={(code) => {
            setValue('mobileCountryCode', code);
            // Clears its error, which was about the length in the other country.
            setValue('mobileNumber', values.mobileNumber);
          }}
          number={field('mobileNumber')}
        />
        <TextField {...field('email')} label="Email" type="email" autoComplete="off" />
        <div className="sm:col-span-2">
          <TextField {...field('address')} label="Address" autoComplete="off" />
        </div>
      </div>
      {values.roleCode === SUB_ADMIN_ROLE_CODE && (
        <fieldset className="mt-6 border-t border-line pt-5">
          <legend className="sr-only">Permissions</legend>
          <p aria-hidden="true" className="font-bold text-ink">
            Permissions
          </p>
          <div className="mt-2 grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3">
            {permissions.map(({ name, description }) => (
              <label key={name} className="flex min-h-11 items-center gap-3 text-sm text-body">
                <input
                  type="checkbox"
                  checked={permissionNames.includes(name)}
                  onChange={(event) => togglePermission(name, event.target.checked)}
                  className="size-5 shrink-0 accent-signal"
                />
                {description.replace(/\.$/, '')}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {/* Beside the button, because the top of a long form may be out of view. */}
      {submitError && (
        <div className="mt-6">
          <Alert tone="error">{submitError}</Alert>
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button type="submit" isLoading={isSubmitting} loadingLabel={submittingLabel}>
          {submitLabel}
        </Button>
        <ButtonLink to={cancelTo} variant="secondary">
          Cancel
        </ButtonLink>
      </div>
    </form>
  );
}
