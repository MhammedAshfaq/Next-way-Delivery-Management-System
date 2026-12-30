import { ApiProperty } from '@nestjs/swagger';

export class PermissionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'deliveries:read' })
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;
}
