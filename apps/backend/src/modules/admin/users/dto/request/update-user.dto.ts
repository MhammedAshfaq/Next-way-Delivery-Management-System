import { Theme, UserStatus } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { OptionalNotNull } from '../../../../../common/decorators/optional-not-null.decorator';
import { MOBILE_NUMBER_PATTERN } from '../../admin-users.constants';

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

  @OptionalNotNull()
  @IsString()
  @Matches(MOBILE_NUMBER_PATTERN)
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
