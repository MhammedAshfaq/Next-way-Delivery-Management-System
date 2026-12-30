import { PermissionEffect } from '@prisma/client';

export interface AssignableRole {
  id: string;
  code: string;
  isSuperAdmin: boolean;
}

export interface PermissionOverride {
  id: string;
  name: string;
  effect: PermissionEffect;
}

export interface AssignablePermission {
  id: string;
  name: string;
  description: string | null;
  /** Whether the Sub Admin role includes it. */
  isDefault: boolean;
}
