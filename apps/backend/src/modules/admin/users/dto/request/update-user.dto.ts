import { ApiPropertyOptional } from '@nestjs/swagger';
import { Theme, UserStatus } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PHONE_COUNTRY_CODES } from '../../../../../common/constants/countries.constants';
import { OptionalNotNull } from '../../../../../common/decorators/optional-not-null.decorator';
import { IsPhoneNumberWithoutCode } from '../../../../../common/decorators/phone-number.decorator';
import { SentTogether } from '../../../../../common/decorators/sent-together.decorator';

export class UpdateUserDto {
  @OptionalNotNull()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName?: string;

  @OptionalNotNull()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName?: string;

  @ApiPropertyOptional({
    enum: PHONE_COUNTRY_CODES,
    description: 'Required with `mobileNumber`.',
    example: '+971',
  })
  @SentTogether('mobileCountryCode', 'mobileNumber')
  @IsIn(PHONE_COUNTRY_CODES)
  mobileCountryCode?: string;

  @ApiPropertyOptional({
    description: 'Without the country code. Required with `mobileCountryCode`.',
    example: '501234567',
  })
  @SentTogether('mobileCountryCode', 'mobileNumber')
  @IsPhoneNumberWithoutCode()
  mobileNumber?: string;

  /** Null removes the email address. */
  @IsOptional()
  @IsEmail()
  @MaxLength(320)
  email?: string | null;

  @OptionalNotNull()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  address?: string;

  @OptionalNotNull()
  @IsEnum(Theme)
  theme?: Theme;

  /** Leaving ACTIVE signs the user out. You cannot change your own status. */
  @OptionalNotNull()
  @IsEnum(UserStatus)
  status?: UserStatus;
}
