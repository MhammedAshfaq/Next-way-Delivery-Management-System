import { ApiError, apiRequest, NotFoundError } from '../../../lib/api-client';

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED';

export interface User {
  id: string;
  employeeCode: string;
  username: string;
  firstName: string;
  lastName: string;
  mobileNumber: string;
  email: string | null;
  address: string;
  status: UserStatus;
  createdAt: string;
  lastLoginAt: string | null;
  roles: { code: string; name: string; isSuperAdmin: boolean }[];
}

export interface UserDetails extends User {
  permissions: string[];
  /** Only a super-admin can change an admin. */
  isAdmin: boolean;
}

export interface UserList {
  items: User[];
  page: number;
  pageSize: number;
  total: number;
}

export interface ListQuery {
  /** `admins` is every kind of admin except the signed-in user; `users` is everyone else. */
  type: 'users' | 'admins';
  pagination: { page: number; pageSize: number };
  /** Part of an employee code, name, username, or email. Empty for everyone. */
  search: string;
}

export interface Role {
  id: string;
  code: string;
  name: string;
  isSuperAdmin: boolean;
  /** Whether the role makes someone an admin. */
  isAdmin: boolean;
  permissions: string[];
}

export interface AssignablePermission {
  name: string;
  description: string;
  /** Whether new sub-admins usually have it. */
  isDefault: boolean;
}

interface NewUser {
  /** A role code, which decides what kind of user this is. */
  role: string;
  /** Required for a sub-admin, and refused for other roles. */
  permissionNames?: string[];
  firstName: string;
  lastName: string;
  username: string;
  password: string;
  mobileNumber: string;
  email: string;
  address: string;
}

export interface UpdateUserRequest {
  firstName?: string;
  lastName?: string;
  mobileNumber?: string;
  email?: string | null;
  address?: string;
  status?: UserStatus;
}

const PATH = '/admin/users';

export const usersApi = {
  list: async (body: ListQuery, accessToken: string, signal: AbortSignal): Promise<UserList> =>
    parseUserList(
      await apiRequest<unknown>(`${PATH}/list`, { method: 'POST', body, accessToken, signal }),
    ),

  get: async (id: string, accessToken: string, signal: AbortSignal): Promise<UserDetails> => {
    const data = await apiRequest<unknown>(`${PATH}/${id}`, { accessToken, signal }).catch(
      (error: unknown) => {
        // The id comes from the address. A mistyped one is refused (400), a deleted one is gone (404).
        if (error instanceof ApiError && (error.status === 400 || error.status === 404)) {
          throw new NotFoundError(error.message);
        }
        throw error;
      },
    );
    if (isRecord(data) && isStringList(data.permissions) && typeof data.isAdmin === 'boolean') {
      const { permissions, isAdmin } = data;
      return { ...parseUser(data), permissions, isAdmin };
    }
    throw new Error('The API returned unexpected user details');
  },

  listRoles: async (accessToken: string, signal: AbortSignal): Promise<Role[]> => {
    const data = await apiRequest<unknown>('/admin/roles', { accessToken, signal });
    if (Array.isArray(data) && data.every(isRole)) {
      return data;
    }
    throw new Error('The API returned an unexpected role list');
  },

  /** What the signed-in user can give to a sub-admin. */
  listAssignablePermissions: async (
    accessToken: string,
    signal: AbortSignal,
  ): Promise<AssignablePermission[]> => {
    const data = await apiRequest<unknown>(`${PATH}/assignable-permissions`, {
      accessToken,
      signal,
    });
    if (!Array.isArray(data)) {
      throw new Error('The API returned an unexpected permission list');
    }
    return data.map(parsePermission);
  },

  create: (body: NewUser, accessToken: string) =>
    apiRequest<unknown>(PATH, { method: 'POST', body, accessToken }),

  replacePermissions: (id: string, permissionNames: string[], accessToken: string) =>
    apiRequest<unknown>(`${PATH}/${id}/permissions`, {
      method: 'POST',
      body: { permissionNames },
      accessToken,
    }),

  update: (id: string, body: UpdateUserRequest, accessToken: string) =>
    apiRequest<unknown>(`${PATH}/${id}`, { method: 'PATCH', body, accessToken }),

  remove: (id: string, accessToken: string) =>
    apiRequest<null>(`${PATH}/${id}`, { method: 'DELETE', accessToken }),
};

function parsePermission(data: unknown): AssignablePermission {
  if (isRecord(data) && typeof data.name === 'string' && typeof data.isDefault === 'boolean') {
    const { name, description, isDefault } = data;
    return { name, description: typeof description === 'string' ? description : name, isDefault };
  }
  throw new Error('The API returned an unexpected permission');
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null;
}

function parseUserList(data: unknown): UserList {
  if (
    isRecord(data) &&
    Array.isArray(data.items) &&
    typeof data.page === 'number' &&
    typeof data.pageSize === 'number' &&
    typeof data.total === 'number'
  ) {
    const { items, page, pageSize, total } = data;
    return { items: items.map(parseUser), page, pageSize, total };
  }
  throw new Error('The API returned an unexpected user list');
}

function parseUser(data: unknown): User {
  if (
    isRecord(data) &&
    typeof data.id === 'string' &&
    typeof data.employeeCode === 'string' &&
    typeof data.username === 'string' &&
    typeof data.firstName === 'string' &&
    typeof data.lastName === 'string' &&
    typeof data.mobileNumber === 'string' &&
    (data.email === null || typeof data.email === 'string') &&
    typeof data.address === 'string' &&
    isStatus(data.status) &&
    typeof data.createdAt === 'string' &&
    (data.lastLoginAt === null || typeof data.lastLoginAt === 'string') &&
    Array.isArray(data.roles) &&
    data.roles.every(isUserRole)
  ) {
    return {
      id: data.id,
      employeeCode: data.employeeCode,
      username: data.username,
      firstName: data.firstName,
      lastName: data.lastName,
      mobileNumber: data.mobileNumber,
      email: data.email,
      address: data.address,
      status: data.status,
      createdAt: data.createdAt,
      lastLoginAt: data.lastLoginAt,
      roles: data.roles,
    };
  }
  throw new Error('The API returned an unexpected user');
}

function isStatus(value: unknown): value is UserStatus {
  return value === 'ACTIVE' || value === 'INACTIVE' || value === 'BLOCKED';
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isUserRole(data: unknown): data is User['roles'][number] {
  return (
    isRecord(data) &&
    typeof data.code === 'string' &&
    typeof data.name === 'string' &&
    typeof data.isSuperAdmin === 'boolean'
  );
}

function isRole(data: unknown): data is Role {
  return (
    isRecord(data) &&
    typeof data.id === 'string' &&
    isUserRole(data) &&
    'isAdmin' in data &&
    typeof data.isAdmin === 'boolean' &&
    'permissions' in data &&
    isStringList(data.permissions)
  );
}
