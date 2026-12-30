import {
  RoleResponseDto,
  RoleWithPermissionsResponseDto,
} from '../../modules/admin/roles/dto/response/role-response.dto';

interface RoleWithPermissionsRecord extends RoleResponseDto {
  isSuperAdmin: boolean;
  permissions: { permission: { name: string } }[];
}

export function listRolesTransformer(
  roles: RoleWithPermissionsRecord[],
): RoleWithPermissionsResponseDto[] {
  return roles.map((role) => ({
    ...mapRole(role),
    isSuperAdmin: role.isSuperAdmin,
    permissions: role.permissions.map(({ permission }) => permission.name),
  }));
}

export function createRoleTransformer(role: RoleResponseDto): RoleResponseDto {
  return mapRole(role);
}

export function updateRoleTransformer(role: RoleResponseDto): RoleResponseDto {
  return mapRole(role);
}

function mapRole(role: RoleResponseDto): RoleResponseDto {
  return {
    id: role.id,
    code: role.code,
    name: role.name,
    description: role.description,
    isActive: role.isActive,
  };
}
