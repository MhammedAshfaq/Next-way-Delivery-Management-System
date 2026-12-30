import { ApiPropertyOptional } from '@nestjs/swagger';
import { UserStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsObject,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { OptionalNotNull } from '../../../../../common/decorators/optional-not-null.decorator';
import { PaginationDto } from '../../../../../common/dto/pagination.dto';
import { ROLE_CODE_PATTERN } from '../../../../rbac/rbac.constants';

const USER_LIST_TYPES = ['users', 'admins'] as const;
type UserListType = (typeof USER_LIST_TYPES)[number];

export class ListUsersDto {
  @ApiPropertyOptional({
    enum: USER_LIST_TYPES,
    description:
      '`users`: everyone without admin access. `admins`: every kind of admin except the caller. Leave it out for both.',
  })
  @OptionalNotNull()
  @IsIn(USER_LIST_TYPES)
  type?: UserListType;

  @ApiPropertyOptional({ type: PaginationDto })
  @OptionalNotNull()
  // ValidateNested alone accepts null.
  @IsObject()
  @ValidateNested()
  @Type(() => PaginationDto)
  pagination: PaginationDto = new PaginationDto();

  @ApiPropertyOptional({ description: 'Part of an employee code, name, username, or email.' })
  @OptionalNotNull()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ description: 'Role code.', example: 'DELIVERY_USER' })
  @OptionalNotNull()
  @IsString()
  @Matches(ROLE_CODE_PATTERN)
  role?: string;

  @ApiPropertyOptional({ enum: UserStatus })
  @OptionalNotNull()
  @IsEnum(UserStatus)
  status?: UserStatus;
}
