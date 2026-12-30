import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsString, Matches } from 'class-validator';
import { normalizePhoneNumber, PHONE_NUMBER_PATTERN } from '../phone-number';

/** A phone number without its country code. Spaces, brackets, dashes, and a leading 0 are removed. */
export const IsPhoneNumberWithoutCode = (): PropertyDecorator =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? normalizePhoneNumber(value) : value,
    ),
    IsString(),
    Matches(PHONE_NUMBER_PATTERN),
  );
