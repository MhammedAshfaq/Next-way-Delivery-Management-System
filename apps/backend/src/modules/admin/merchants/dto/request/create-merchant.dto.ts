import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  COUNTRY_CODES,
  PHONE_COUNTRY_CODES,
} from '../../../../../common/constants/countries.constants';
import { OptionalNotNull } from '../../../../../common/decorators/optional-not-null.decorator';
import { IsPhoneNumberWithoutCode } from '../../../../../common/decorators/phone-number.decorator';
import { Trim } from '../../../../../common/decorators/trim.decorator';

export class CreateMerchantDto {
  @ApiProperty({ example: 'Al Quoz Trading LLC' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiProperty({ enum: PHONE_COUNTRY_CODES, example: '+971' })
  @IsIn(PHONE_COUNTRY_CODES)
  phoneCountryCode!: string;

  @ApiProperty({ description: 'Without the country code.', example: '501234567' })
  @IsPhoneNumberWithoutCode()
  phoneNumber!: string;

  @ApiProperty({ example: 'Warehouse 4, 19B Street, Al Quoz, Dubai' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  address!: string;

  @ApiProperty({
    enum: COUNTRY_CODES,
    description: 'Decides which format the tax number must have.',
    example: 'AE',
  })
  @IsIn(COUNTRY_CODES)
  country!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'The TRN in the UAE, or the VAT or tax number elsewhere.',
    example: '100123456700003',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  taxNumber?: string | null;

  @ApiPropertyOptional({ description: 'Off when left out. Only saved for now.' })
  @OptionalNotNull()
  @IsBoolean()
  autoAdjust?: boolean;
}
