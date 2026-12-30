import { ValidateIf } from 'class-validator';

/**
 * For fields of an update that only make sense as a pair, such as a phone number and its country
 * code. Both may be left out, but sending one makes the other required. Put it on both fields.
 */
export const SentTogether = (...fields: string[]): PropertyDecorator =>
  ValidateIf((dto: Record<string, unknown>) => fields.some((field) => dto[field] !== undefined));
