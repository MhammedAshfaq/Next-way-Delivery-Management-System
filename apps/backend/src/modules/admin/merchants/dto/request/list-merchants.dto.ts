import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsObject, IsString, MaxLength, ValidateNested } from 'class-validator';
import { OptionalNotNull } from '../../../../../common/decorators/optional-not-null.decorator';
import { PaginationDto } from '../../../../../common/dto/pagination.dto';

export class ListMerchantsDto {
  @ApiPropertyOptional({ type: PaginationDto })
  @OptionalNotNull()
  // ValidateNested alone accepts null.
  @IsObject()
  @ValidateNested()
  @Type(() => PaginationDto)
  pagination: PaginationDto = new PaginationDto();

  @ApiPropertyOptional({ description: 'Part of a merchant code or name.' })
  @OptionalNotNull()
  @IsString()
  @MaxLength(100)
  search?: string;
}
