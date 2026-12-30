import { UserProfile } from '../../db/users/users.repository';
import { AssignablePermissionResponseDto } from '../../modules/admin/users/dto/response/assignable-permission-response.dto';
import { UserDetailsResponseDto } from '../../modules/admin/users/dto/response/user-details-response.dto';
import { UserListResponseDto } from '../../modules/admin/users/dto/response/user-list-response.dto';
import { UserResponseDto } from '../../modules/admin/users/dto/response/user-response.dto';
import { AssignablePermission } from '../../types/rbac/rbac.types';

export function createUserTransformer(user: UserProfile): UserResponseDto {
  return mapUser(user);
}

export function listUsersTransformer(
  users: UserProfile[],
  pagination: { page: number; pageSize: number; total: number },
): UserListResponseDto {
  return {
    items: users.map(mapUser),
    page: pagination.page,
    pageSize: pagination.pageSize,
    total: pagination.total,
  };
}

export function getUserTransformer(
  user: UserProfile,
  access: { permissions: string[]; isAdmin: boolean },
): UserDetailsResponseDto {
  return { ...mapUser(user), permissions: access.permissions, isAdmin: access.isAdmin };
}

export function updateUserTransformer(user: UserProfile): UserResponseDto {
  return mapUser(user);
}

export function replaceUserRolesTransformer(user: UserProfile): UserResponseDto {
  return mapUser(user);
}

export function replaceUserPermissionsTransformer(user: UserProfile): UserResponseDto {
  return mapUser(user);
}

export function listAssignablePermissionsTransformer(
  permissions: AssignablePermission[],
): AssignablePermissionResponseDto[] {
  return permissions.map(({ name, description, isDefault }) => ({ name, description, isDefault }));
}

// Fields are listed one by one so new database columns are never exposed by accident.
function mapUser(user: UserProfile): UserResponseDto {
  return {
    id: user.id,
    employeeCode: user.employeeCode,
    username: user.username,
    mobileCountryCode: user.mobileCountryCode,
    mobileNumber: user.mobileNumber,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    address: user.address,
    status: user.status,
    theme: user.theme,
    failedLoginAttempts: user.failedLoginAttempts,
    lockedUntil: user.lockedUntil,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    roles: user.roles.map(({ role }) => ({
      id: role.id,
      code: role.code,
      name: role.name,
      isSuperAdmin: role.isSuperAdmin,
    })),
    permissionOverrides: user.permissionOverrides.map(({ permission, effect }) => ({
      permissionName: permission.name,
      effect,
    })),
  };
}
