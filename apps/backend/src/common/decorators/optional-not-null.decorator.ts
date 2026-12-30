import { ValidateIf } from 'class-validator';

/** Lets a field be left out but not set to null. `@IsOptional` skips validation for both. */
export const OptionalNotNull = (): PropertyDecorator =>
  ValidateIf((_object, value) => value !== undefined);
