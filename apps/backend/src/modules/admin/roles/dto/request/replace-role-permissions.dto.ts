import { ArrayUnique, IsArray, IsString, Matches } from 'class-validator';
import { PERMISSION_NAME_PATTERN } from '../../../../rbac/rbac.constants';

export class ReplaceRolePermissionsDto {
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(PERMISSION_NAME_PATTERN, { each: true })
  permissionNames!: string[];
}
