import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import {
  COUNTRY_CODES,
  PHONE_COUNTRY_CODES,
} from '../../../../../common/constants/countries.constants';
import { OptionalNotNull } from '../../../../../common/decorators/optional-not-null.decorator';
import { IsPhoneNumberWithoutCode } from '../../../../../common/decorators/phone-number.decorator';
import { SentTogether } from '../../../../../common/decorators/sent-together.decorator';
import { Trim } from '../../../../../common/decorators/trim.decorator';

export class UpdateMerchantDto {
  @OptionalNotNull()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({
    enum: PHONE_COUNTRY_CODES,
    description: 'Required with `phoneNumber`.',
    example: '+971',
  })
  @SentTogether('phoneCountryCode', 'phoneNumber')
  @IsIn(PHONE_COUNTRY_CODES)
  phoneCountryCode?: string;

  @ApiPropertyOptional({
    description: 'Without the country code. Required with `phoneCountryCode`.',
    example: '501234567',
  })
  @SentTogether('phoneCountryCode', 'phoneNumber')
  @IsPhoneNumberWithoutCode()
  phoneNumber?: string;

  @OptionalNotNull()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  address?: string;

  @ApiPropertyOptional({
    enum: COUNTRY_CODES,
    description: 'Required with `taxNumber`, because it decides the format.',
    example: 'AE',
  })
  @SentTogether('country', 'taxNumber')
  @IsIn(COUNTRY_CODES)
  country?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Required with `country`. Null removes it.',
    example: '100123456700003',
  })
  @ValidateIf(
    ({ country, taxNumber }: UpdateMerchantDto) =>
      taxNumber !== null && (country !== undefined || taxNumber !== undefined),
  )
  @IsString()
  @MaxLength(64)
  taxNumber?: string | null;

  @OptionalNotNull()
  @IsBoolean()
  autoAdjust?: boolean;
}
