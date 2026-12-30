import { useState } from 'react';
import { TextField, type TextFieldProps } from './TextField';

type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'trailing'>;

/** A TextField for passwords, with a button that shows or hides what was typed. */
export function PasswordField(props: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <TextField
      {...props}
      type={isVisible ? 'text' : 'password'}
      autoCapitalize="none"
      spellCheck={false}
      trailing={
        <button
          type="button"
          onClick={() => setIsVisible((current) => !current)}
          aria-label={`${isVisible ? 'Hide' : 'Show'} ${props.label.toLowerCase()}`}
          className="min-h-9 rounded-md px-2.5 text-sm font-semibold text-muted transition-colors hover:bg-canvas hover:text-ink"
        >
          {isVisible ? 'Hide' : 'Show'}
        </button>
      }
    />
  );
}
