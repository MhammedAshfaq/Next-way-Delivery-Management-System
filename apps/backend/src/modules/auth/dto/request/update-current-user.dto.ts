import { Theme } from '@prisma/client';
import { IsEnum } from 'class-validator';

/** Only what users may change about themselves. Everything else goes through the admin API. */
export class UpdateCurrentUserDto {
  @IsEnum(Theme)
  theme!: Theme;
}
