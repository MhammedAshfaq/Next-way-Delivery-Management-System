import { ApiProperty } from '@nestjs/swagger';

export class TokenResponseDto {
  @ApiProperty({ description: 'Short-lived token sent as `Authorization: Bearer <token>`.' })
  accessToken!: string;

  @ApiProperty({ description: 'Single-use token that obtains the next pair of tokens.' })
  refreshToken!: string;

  @ApiProperty({ enum: ['Bearer'] })
  tokenType!: 'Bearer';

  @ApiProperty({ description: 'Access token lifetime in seconds.', example: 600 })
  expiresIn!: number;
}
