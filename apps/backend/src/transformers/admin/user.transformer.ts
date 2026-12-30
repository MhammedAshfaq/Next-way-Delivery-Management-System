import { UserProfile } from '../../db/users/users.repository';
import { UserListResponseDto } from '../../modules/admin/users/dto/response/user-list-response.dto';
import { UserResponseDto } from '../../modules/admin/users/dto/response/user-response.dto';

export function createUserTransformer(user: UserProfile): UserResponseDto {
  return mapUser(user);
}

export function listUsersTransformer(
  users: UserProfile[],
  pagination: { page: number; limit: number; total: number },
): UserListResponseDto {
  return {
    items: users.map(mapUser),
    page: pagination.page,
    limit: pagination.limit,
    total: pagination.total,
  };
}

export function getUserTransformer(user: UserProfile): UserResponseDto {
  return mapUser(user);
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

// Fields are listed one by one so new database columns are never exposed by accident.
function mapUser(user: UserProfile): UserResponseDto {
  return {
    id: user.id,
    employeeCode: user.employeeCode,
    username: user.username,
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
