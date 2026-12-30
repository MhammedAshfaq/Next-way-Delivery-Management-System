import type { FormEvent, ReactNode } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';

interface AuthFormProps {
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  submitLabel: string;
  submittingLabel: string;
  isSubmitting: boolean;
  submitError: string | null;
  /** Shown above the fields until a submit error replaces it. */
  notice?: ReactNode;
  /** The form's fields. */
  children: ReactNode;
}

/** The shared frame of every credential form: message, fields, and submit button. */
export function AuthForm({
  onSubmit,
  submitLabel,
  submittingLabel,
  isSubmitting,
  submitError,
  notice,
  children,
}: AuthFormProps) {
  return (
    // noValidate: useForm shows its own messages instead of the browser's pop-ups.
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="mt-8 space-y-5">
      {submitError ? <Alert tone="error">{submitError}</Alert> : notice}
      {children}
      <Button
        type="submit"
        isLoading={isSubmitting}
        loadingLabel={submittingLabel}
        className="min-h-12 w-full"
      >
        {submitLabel}
      </Button>
    </form>
  );
}
