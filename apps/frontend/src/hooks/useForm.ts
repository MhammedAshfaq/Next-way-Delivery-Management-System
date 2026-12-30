import { type ChangeEvent, type FormEvent, useRef, useState } from 'react';
import { getErrorMessage } from '../lib/api-client';

export type FormErrors<Values> = Partial<Record<keyof Values, string>>;

interface UseFormOptions<Values> {
  initialValues: Values;
  validate: (values: Values) => FormErrors<Values>;
  onSubmit: (values: Values) => Promise<void>;
}

/** Shared behavior for every form: values, validation, submit state, and API errors. */
export function useForm<Values extends { [Key in keyof Values]: string }>({
  initialValues,
  validate,
  onSubmit,
}: UseFormOptions<Values>) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<FormErrors<Values>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // State updates are not immediate, so a ref is what blocks a fast second submit.
  const submitting = useRef(false);

  function setValue(name: keyof Values, value: string): void {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function field<Name extends keyof Values & string>(name: Name) {
    return {
      name,
      value: values[name],
      error: errors[name],
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        setValue(name, event.target.value),
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting.current) {
      return;
    }

    const nextErrors = validate(values);
    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.values(nextErrors).some(Boolean)) {
      focusFirstInvalidField(event.currentTarget, nextErrors);
      return;
    }

    submitting.current = true;
    setIsSubmitting(true);
    try {
      await onSubmit(values);
    } catch (error) {
      setSubmitError(getErrorMessage(error));
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  return { values, field, setValue, handleSubmit, submitError, isSubmitting };
}

function focusFirstInvalidField(form: HTMLFormElement, errors: Record<string, unknown>): void {
  for (const element of form.elements) {
    if (
      (element instanceof HTMLInputElement || element instanceof HTMLSelectElement) &&
      errors[element.name]
    ) {
      element.focus();
      return;
    }
  }
}
