import { ApiProperty } from '@nestjs/swagger';
import { UserResponseDto } from './user-response.dto';

export class UserDetailsResponseDto extends UserResponseDto {
  @ApiProperty({
    type: [String],
    example: ['deliveries:read'],
    description: 'Everything the user may do, from roles and overrides together.',
  })
  permissions!: string[];

  @ApiProperty({ description: 'Admins can only be changed by a super-admin.' })
  isAdmin!: boolean;
}
