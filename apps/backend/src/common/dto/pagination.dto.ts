import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';
import { OptionalNotNull } from '../decorators/optional-not-null.decorator';

/** The `pagination` part of every list payload. */
export class PaginationDto {
  @ApiPropertyOptional({ description: 'The page to return, starting at 1.' })
  @OptionalNotNull()
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ description: 'How many items are on a page.' })
  @OptionalNotNull()
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = 20;
}
