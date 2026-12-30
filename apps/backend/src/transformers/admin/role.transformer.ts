import {
  RoleResponseDto,
  RoleWithPermissionsResponseDto,
} from '../../modules/admin/roles/dto/response/role-response.dto';
import { isAdminPermission } from '../../modules/rbac/rbac.constants';

interface RoleWithPermissionsRecord extends RoleResponseDto {
  isSuperAdmin: boolean;
  permissions: { permission: { name: string } }[];
}

export function listRolesTransformer(
  roles: RoleWithPermissionsRecord[],
): RoleWithPermissionsResponseDto[] {
  return roles.map((role) => {
    const permissions = role.permissions.map(({ permission }) => permission.name);
    return {
      ...mapRole(role),
      isSuperAdmin: role.isSuperAdmin,
      isAdmin: role.isSuperAdmin || permissions.some(isAdminPermission),
      permissions,
    };
  });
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
