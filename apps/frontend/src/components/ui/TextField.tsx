import { type InputHTMLAttributes, type ReactNode, useId } from 'react';

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  /** A control placed inside the field on the right, such as a show-password button. */
  trailing?: ReactNode;
  /** A link shown at the right end of the label's line, such as "Forgot password?". */
  labelAction?: ReactNode;
}

/** A labelled input with its hint and error. Spread the result of `useForm().field()` into it. */
export function TextField({
  label,
  error,
  hint,
  trailing,
  labelAction,
  ...input
}: TextFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className="relative">
      <label htmlFor={id} className="block text-sm font-semibold text-ink">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          {...input}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={`block min-h-12 w-full rounded-lg border bg-surface px-3.5 text-base text-body transition-colors duration-150 ${
            trailing ? 'pr-12' : ''
          } ${error ? 'border-danger' : 'border-field hover:border-ink'}`}
        />
        {trailing && <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>}
      </div>
      {/* After the input, so the Tab key goes from the field above straight to this input. */}
      {labelAction && <div className="absolute -top-1 right-0">{labelAction}</div>}
      {message && (
        <p id={messageId} className={`mt-1.5 text-sm ${error ? 'text-danger' : 'text-muted'}`}>
          {message}
        </p>
      )}
    </div>
  );
}
