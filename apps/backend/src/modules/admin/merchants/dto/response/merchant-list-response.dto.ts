import { ApiProperty } from '@nestjs/swagger';
import { MerchantResponseDto } from './merchant-response.dto';

export class MerchantListResponseDto {
  @ApiProperty({ type: [MerchantResponseDto] })
  items!: MerchantResponseDto[];

  @ApiProperty()
  page!: number;

  @ApiProperty()
  pageSize!: number;

  @ApiProperty()
  total!: number;
}
