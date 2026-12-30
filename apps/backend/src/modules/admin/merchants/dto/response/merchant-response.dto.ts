import { ApiProperty } from '@nestjs/swagger';

export class MerchantResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'MER-001000' })
  merchantCode!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ example: '+971' })
  phoneCountryCode!: string;

  @ApiProperty({ description: 'Without the country code.', example: '501234567' })
  phoneNumber!: string;

  @ApiProperty()
  address!: string;

  @ApiProperty({ example: 'AE' })
  country!: string;

  @ApiProperty({ type: String, nullable: true, example: '100123456700003' })
  taxNumber!: string | null;

  @ApiProperty()
  autoAdjust!: boolean;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}
