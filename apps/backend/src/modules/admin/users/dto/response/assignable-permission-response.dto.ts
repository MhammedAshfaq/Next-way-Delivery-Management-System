import { ApiProperty } from '@nestjs/swagger';

export class AssignablePermissionResponseDto {
  @ApiProperty({ example: 'deliveries:read' })
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ description: 'Whether the Sub Admin role includes it.' })
  isDefault!: boolean;
}
