import { Transform } from 'class-transformer';

/** Removes spaces around a text before it is validated, so a field of only spaces is empty. */
export const Trim = (): PropertyDecorator =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));
