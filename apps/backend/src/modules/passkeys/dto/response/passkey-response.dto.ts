import { ApiProperty } from '@nestjs/swagger';

export class PasskeyResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'My iPhone' })
  name!: string;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty({ type: Date, nullable: true, description: 'Null until the first login with it.' })
  lastUsedAt!: Date | null;
}
