import { ArrayMaxSize, ArrayUnique, IsArray, IsString, Matches, MaxLength } from 'class-validator';
import { PERMISSION_NAME_PATTERN } from '../../../../rbac/rbac.constants';

export class ReplaceUserPermissionsDto {
  /** Everything the user may do. Permissions of their role that are missing here are taken away. */
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(128, { each: true })
  @Matches(PERMISSION_NAME_PATTERN, { each: true })
  permissionNames!: string[];
}
