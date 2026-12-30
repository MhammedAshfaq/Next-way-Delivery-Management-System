import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { OptionalNotNull } from '../../../../../common/decorators/optional-not-null.decorator';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../../../../auth/auth.constants';
import { PERMISSION_NAME_PATTERN, ROLE_CODE_PATTERN } from '../../../../rbac/rbac.constants';
import { MOBILE_NUMBER_PATTERN } from '../../admin-users.constants';

export class CreateUserDto {
  @IsString()
  @Matches(/^[A-Za-z0-9._-]{3,64}$/)
  username!: string;

  @IsString()
  @Matches(MOBILE_NUMBER_PATTERN)
  mobileNumber!: string;

  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @MaxLength(PASSWORD_MAX_LENGTH)
  password!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName!: string;

  @IsEmail()
  @MaxLength(320)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  address!: string;

  /** A role code such as `DELIVERY_USER`, `ACCOUNT_ADMIN`, or `SUB_ADMIN`. */
  @IsString()
  @Matches(ROLE_CODE_PATTERN)
  role!: string;

  /** Everything a new sub-admin may do. Required for `SUB_ADMIN`, and refused for other roles. */
  @OptionalNotNull()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(128, { each: true })
  @Matches(PERMISSION_NAME_PATTERN, { each: true })
  permissionNames?: string[];
}
