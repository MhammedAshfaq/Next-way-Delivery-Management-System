import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { toAuditFields } from '../../../common/audit-fields';
import { COUNTRIES } from '../../../common/constants/countries.constants';
import { ERROR_MESSAGES } from '../../../common/constants/messages.constants';
import { MerchantsRepository } from '../../../db/merchants/merchants.repository';
import {
  createMerchantTransformer,
  getMerchantTransformer,
  listMerchantsTransformer,
  updateMerchantTransformer,
} from '../../../transformers/admin/merchant.transformer';
import { ActorContext } from '../../../types/auth/request-context.types';
import { CreateMerchantDto } from './dto/request/create-merchant.dto';
import { ListMerchantsDto } from './dto/request/list-merchants.dto';
import { UpdateMerchantDto } from './dto/request/update-merchant.dto';
import { MerchantListResponseDto } from './dto/response/merchant-list-response.dto';
import { MerchantResponseDto } from './dto/response/merchant-response.dto';

@Injectable()
export class AdminMerchantsService {
  constructor(private readonly merchantsRepository: MerchantsRepository) {}

  async create(dto: CreateMerchantDto, actor: ActorContext): Promise<MerchantResponseDto> {
    const merchant = await this.merchantsRepository.create({
      data: {
        name: dto.name,
        phoneCountryCode: dto.phoneCountryCode,
        phoneNumber: dto.phoneNumber,
        address: dto.address,
        country: dto.country,
        taxNumber: parseTaxNumber(dto.country, dto.taxNumber),
        autoAdjust: dto.autoAdjust ?? false,
      },
      ...toAuditFields(actor),
    });
    return createMerchantTransformer(merchant);
  }

  async list(dto: ListMerchantsDto): Promise<MerchantListResponseDto> {
    const { page, pageSize } = dto.pagination;
    const { data, total } = await this.merchantsRepository.list({
      page,
      pageSize,
      search: dto.search,
    });
    return listMerchantsTransformer(data, { page, pageSize, total });
  }

  async getById(id: string): Promise<MerchantResponseDto> {
    const merchant = await this.merchantsRepository.findById(id);
    if (!merchant) {
      throw new NotFoundException(ERROR_MESSAGES.MERCHANTS.NOT_FOUND);
    }
    return getMerchantTransformer(merchant);
  }

  async update(
    id: string,
    dto: UpdateMerchantDto,
    actor: ActorContext,
  ): Promise<MerchantResponseDto> {
    const fields = Object.keys(dto);
    if (fields.length === 0) {
      throw new BadRequestException(ERROR_MESSAGES.MERCHANTS.NO_FIELDS_TO_UPDATE);
    }
    const merchant = await this.merchantsRepository.update({
      id,
      data: {
        name: dto.name,
        phoneCountryCode: dto.phoneCountryCode,
        phoneNumber: dto.phoneNumber,
        address: dto.address,
        country: dto.country,
        // The two are always sent together, so an old tax number never stays with a new country.
        taxNumber: dto.country && parseTaxNumber(dto.country, dto.taxNumber),
        autoAdjust: dto.autoAdjust,
      },
      fields,
      ...toAuditFields(actor),
    });
    if (!merchant) {
      throw new NotFoundException(ERROR_MESSAGES.MERCHANTS.NOT_FOUND);
    }
    return updateMerchantTransformer(merchant);
  }

  async delete(id: string, actor: ActorContext): Promise<void> {
    const isDeleted = await this.merchantsRepository.softDelete({ id, ...toAuditFields(actor) });
    if (!isDeleted) {
      throw new NotFoundException(ERROR_MESSAGES.MERCHANTS.NOT_FOUND);
    }
  }
}

/** Removes spaces and uses capitals. Null when there is none. */
function parseTaxNumber(countryCode: string, taxNumber?: string | null): string | null {
  const value = taxNumber?.replace(/\s/g, '').toUpperCase();
  if (!value) {
    return null;
  }
  const country = COUNTRIES.find(({ code }) => code === countryCode);
  if (!country?.taxPattern.test(value)) {
    throw new BadRequestException(
      ERROR_MESSAGES.MERCHANTS.INVALID_TAX_NUMBER(country?.taxLabel, country?.taxFormat),
    );
  }
  return value;
}
