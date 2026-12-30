import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { PHONE_COUNTRY_CODES } from '../src/common/constants/countries.constants';
import { normalizePhoneNumber, PHONE_NUMBER_PATTERN } from '../src/common/phone-number';

const prisma = new PrismaClient();

const permissions = [
  ['*', 'All permissions; reserved for the protected super-admin role.'],
  ['users:create', 'Create users.'],
  ['users:read', 'Read user profiles.'],
  ['users:update', 'Update user profiles and status.'],
  ['users:delete', 'Delete users.'],
  ['users:assign-role', 'Assign roles to users.'],
  ['users:assign-permission', 'Assign user permission overrides.'],
  // In no role by default: a super-admin gives it to chosen sub-admins.
  ['admins:create', 'Create sub-admins.'],
  ['roles:read', 'Read roles and permissions.'],
  ['roles:manage', 'Create roles and manage their permissions.'],
  // In no role by default, like admins:create.
  ['merchants:create', 'Create merchants.'],
  ['merchants:read', 'Read merchants.'],
  ['merchants:update', 'Update merchants.'],
  ['merchants:delete', 'Delete merchants.'],
  ['deliveries:create', 'Create deliveries.'],
  ['deliveries:read', 'Read deliveries.'],
  ['deliveries:update', 'Update deliveries.'],
] as const;

const roleDefinitions = [
  {
    code: 'SUPER_ADMIN',
    name: 'Super Admin',
    description: 'Protected system administrator role.',
    isSuperAdmin: true,
    permissions: ['*'],
  },
  {
    code: 'SUB_ADMIN',
    name: 'Sub Admin',
    description: 'Administrator with a delegable subset of system permissions.',
    isSuperAdmin: false,
    permissions: [
      'users:create',
      'users:read',
      'users:update',
      'users:delete',
      'users:assign-role',
      'users:assign-permission',
      'roles:read',
      'deliveries:read',
      'deliveries:update',
    ],
  },
  {
    code: 'DELIVERY_USER',
    name: 'Delivery User',
    description: 'Delivery operations user.',
    isSuperAdmin: false,
    permissions: ['deliveries:read', 'deliveries:update'],
  },
] as const;

class SeedConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SeedConfigurationError';
  }
}

async function seed(): Promise<void> {
  await prisma.permission.createMany({
    data: permissions.map(([name, description]) => ({
      name,
      description,
    })),
    skipDuplicates: true,
  });

  for (const definition of roleDefinitions) {
    const role = await prisma.role.upsert({
      where: { code: definition.code },
      create: {
        code: definition.code,
        name: definition.name,
        description: definition.description,
        isSuperAdmin: definition.isSuperAdmin,
      },
      update: {
        name: definition.name,
        description: definition.description,
        isSuperAdmin: definition.isSuperAdmin,
      },
    });
    const rolePermissions = await prisma.permission.findMany({
      where: { name: { in: [...definition.permissions] } },
      select: { id: true },
    });
    await prisma.rolePermission.createMany({
      data: rolePermissions.map(({ id: permissionId }) => ({ roleId: role.id, permissionId })),
      skipDuplicates: true,
    });
  }

  const superAdminRole = await prisma.role.findUniqueOrThrow({
    where: { code: 'SUPER_ADMIN' },
  });
  const existingAdmin = await prisma.userRole.findFirst({
    where: {
      roleId: superAdminRole.id,
      user: { status: 'ACTIVE', deletedAt: null },
    },
    select: { userId: true },
  });
  if (existingAdmin) {
    console.info('Super-admin bootstrap already completed.');
    return;
  }

  const admin = {
    username: required('BOOTSTRAP_ADMIN_USERNAME').trim().toLowerCase(),
    password: required('BOOTSTRAP_ADMIN_PASSWORD'),
    firstName: required('BOOTSTRAP_ADMIN_FIRST_NAME').trim(),
    lastName: required('BOOTSTRAP_ADMIN_LAST_NAME').trim(),
    email: required('BOOTSTRAP_ADMIN_EMAIL').trim().toLowerCase(),
    ...splitMobileNumber(required('BOOTSTRAP_ADMIN_MOBILE')),
    address: required('BOOTSTRAP_ADMIN_ADDRESS').trim(),
  };
  // The same rule as CreateUserDto. Login treats anything containing "@" as an email address.
  if (!/^[a-z0-9._-]{3,64}$/.test(admin.username)) {
    throw new SeedConfigurationError(
      'BOOTSTRAP_ADMIN_USERNAME must be 3 to 64 letters, numbers, dots, dashes, or underscores',
    );
  }
  if (admin.password.length < 12 || admin.password.length > 128) {
    throw new SeedConfigurationError(
      'BOOTSTRAP_ADMIN_PASSWORD must be between 12 and 128 characters',
    );
  }

  const passwordHash = await argon2.hash(admin.password, {
    type: argon2.argon2id,
    memoryCost: 19 * 1024,
    timeCost: 2,
    parallelism: 1,
    hashLength: 32,
  });
  await prisma.$transaction(async (transaction) => {
    const user = await transaction.user.create({
      data: {
        username: admin.username,
        passwordHash,
        firstName: admin.firstName,
        lastName: admin.lastName,
        email: admin.email,
        mobileCountryCode: admin.mobileCountryCode,
        mobileNumber: admin.mobileNumber,
        address: admin.address,
        roles: { create: { roleId: superAdminRole.id } },
      },
    });
    await transaction.auditLog.create({
      data: {
        eventType: 'bootstrap.super_admin.created',
        targetUserId: user.id,
        metadata: { roleCode: superAdminRole.code },
      },
    });
  });
  console.info('Super-admin bootstrap completed.');
}

/** `+971 50 123 4567` becomes `+971` and `501234567`. Without a plus sign it is a UAE number. */
function splitMobileNumber(value: string): { mobileCountryCode: string; mobileNumber: string } {
  const number = value.trim();
  const mobileCountryCode = number.startsWith('+')
    ? PHONE_COUNTRY_CODES.find((code) => number.startsWith(code))
    : '+971';
  const mobileNumber = normalizePhoneNumber(number.replace(mobileCountryCode ?? '', ''));
  if (!mobileCountryCode || !PHONE_NUMBER_PATTERN.test(mobileNumber)) {
    throw new SeedConfigurationError(
      'BOOTSTRAP_ADMIN_MOBILE must be a mobile number such as +971501234567, from a supported country',
    );
  }
  return { mobileCountryCode, mobileNumber };
}

function required(name: string): string {
  const value = process.env[name];
  if (!value?.trim()) {
    throw new SeedConfigurationError(`${name} is required for first super-admin bootstrap`);
  }
  return value;
}

void seed()
  .catch((error: unknown) => {
    if (error instanceof SeedConfigurationError) {
      console.error('Identity seed failed:', error.message);
      process.exitCode = 1;
      return;
    }
    console.error(
      'Identity seed failed.',
      error instanceof Error ? error.name : 'Unknown error',
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
