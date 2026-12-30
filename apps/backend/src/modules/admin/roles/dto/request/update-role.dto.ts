import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { OptionalNotNull } from '../../../../../common/decorators/optional-not-null.decorator';

export class UpdateRoleDto {
  @OptionalNotNull()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  /** Null removes the description. */
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @OptionalNotNull()
  @IsBoolean()
  isActive?: boolean;
}
