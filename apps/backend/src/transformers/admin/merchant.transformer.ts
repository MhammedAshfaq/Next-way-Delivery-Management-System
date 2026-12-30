import { MerchantRecord } from '../../db/merchants/merchants.repository';
import { MerchantListResponseDto } from '../../modules/admin/merchants/dto/response/merchant-list-response.dto';
import { MerchantResponseDto } from '../../modules/admin/merchants/dto/response/merchant-response.dto';

export function createMerchantTransformer(merchant: MerchantRecord): MerchantResponseDto {
  return mapMerchant(merchant);
}

export function listMerchantsTransformer(
  merchants: MerchantRecord[],
  pagination: { page: number; pageSize: number; total: number },
): MerchantListResponseDto {
  return {
    items: merchants.map(mapMerchant),
    page: pagination.page,
    pageSize: pagination.pageSize,
    total: pagination.total,
  };
}

export function getMerchantTransformer(merchant: MerchantRecord): MerchantResponseDto {
  return mapMerchant(merchant);
}

export function updateMerchantTransformer(merchant: MerchantRecord): MerchantResponseDto {
  return mapMerchant(merchant);
}

// Fields are listed one by one so new database columns are never exposed by accident.
function mapMerchant(merchant: MerchantRecord): MerchantResponseDto {
  return {
    id: merchant.id,
    merchantCode: merchant.merchantCode,
    name: merchant.name,
    phoneCountryCode: merchant.phoneCountryCode,
    phoneNumber: merchant.phoneNumber,
    address: merchant.address,
    country: merchant.country,
    taxNumber: merchant.taxNumber,
    autoAdjust: merchant.autoAdjust,
    createdAt: merchant.createdAt,
    updatedAt: merchant.updatedAt,
  };
}
