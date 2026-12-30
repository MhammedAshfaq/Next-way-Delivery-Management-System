import { PermissionResponseDto } from '../../modules/admin/roles/dto/response/permission-response.dto';

export function listPermissionsTransformer(
  permissions: PermissionResponseDto[],
): PermissionResponseDto[] {
  return permissions.map((permission) => ({
    id: permission.id,
    name: permission.name,
    description: permission.description,
  }));
}
