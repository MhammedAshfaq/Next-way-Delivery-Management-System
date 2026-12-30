import { ApiProperty } from '@nestjs/swagger';
import { Theme } from '@prisma/client';

export class CurrentUserResponseDto {
  @ApiProperty({ example: 'ops.admin' })
  username!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty({ enum: Theme })
  theme!: Theme;
}
