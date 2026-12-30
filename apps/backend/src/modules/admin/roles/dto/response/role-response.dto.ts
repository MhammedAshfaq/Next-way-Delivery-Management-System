import { ApiProperty } from '@nestjs/swagger';

export class RoleResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'DELIVERY_USER' })
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty()
  isActive!: boolean;
}

export class RoleWithPermissionsResponseDto extends RoleResponseDto {
  @ApiProperty()
  isSuperAdmin!: boolean;

  @ApiProperty({ description: 'Whether the role makes someone an admin.' })
  isAdmin!: boolean;

  @ApiProperty({ type: [String], example: ['deliveries:read'] })
  permissions!: string[];
}
