import { PermissionEffect } from '@prisma/client';
import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsEnum, IsString, Matches, ValidateNested } from 'class-validator';
import { PERMISSION_NAME_PATTERN } from '../../../../rbac/rbac.constants';

export class UserPermissionDto {
  @IsString()
  @Matches(PERMISSION_NAME_PATTERN)
  permissionName!: string;

  @IsEnum(PermissionEffect)
  effect!: PermissionEffect;
}

export class ReplaceUserPermissionsDto {
  @IsArray()
  @ArrayUnique((item: UserPermissionDto) => item.permissionName)
  @ValidateNested({ each: true })
  @Type(() => UserPermissionDto)
  permissions!: UserPermissionDto[];
}
