import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { ROLE_CODE_PATTERN } from '../../../../rbac/rbac.constants';

export class CreateRoleDto {
  @IsString()
  @Matches(ROLE_CODE_PATTERN)
  code!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}
