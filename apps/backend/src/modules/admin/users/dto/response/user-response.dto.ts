import { ApiProperty } from '@nestjs/swagger';
import { PermissionEffect, Theme, UserStatus } from '@prisma/client';

export class UserRoleResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'DELIVERY_USER' })
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  isSuperAdmin!: boolean;
}

export class UserPermissionOverrideResponseDto {
  @ApiProperty({ example: 'deliveries:read' })
  permissionName!: string;

  @ApiProperty({ enum: PermissionEffect })
  effect!: PermissionEffect;
}

export class UserResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'EMP-000001' })
  employeeCode!: string;

  @ApiProperty()
  username!: string;

  @ApiProperty({ example: '+971' })
  mobileCountryCode!: string;

  @ApiProperty({ description: 'Without the country code.', example: '501234567' })
  mobileNumber!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;

  @ApiProperty()
  address!: string;

  @ApiProperty({ enum: UserStatus })
  status!: UserStatus;

  @ApiProperty({ enum: Theme })
  theme!: Theme;

  @ApiProperty()
  failedLoginAttempts!: number;

  @ApiProperty({ type: Date, nullable: true })
  lockedUntil!: Date | null;

  @ApiProperty({ type: Date, nullable: true })
  lastLoginAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  @ApiProperty({ type: [UserRoleResponseDto] })
  roles!: UserRoleResponseDto[];

  @ApiProperty({ type: [UserPermissionOverrideResponseDto] })
  permissionOverrides!: UserPermissionOverrideResponseDto[];
}
