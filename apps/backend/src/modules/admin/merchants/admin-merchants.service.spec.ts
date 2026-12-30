import { NotFoundException, Type, ValidationPipe } from '@nestjs/common';
import { MerchantsRepository } from '../../../db/merchants/merchants.repository';
import { REQUIRED_PERMISSIONS } from '../../rbac/decorators/require-permissions.decorator';
import { AdminMerchantsController } from './admin-merchants.controller';
import { AdminMerchantsService } from './admin-merchants.service';
import { CreateMerchantDto } from './dto/request/create-merchant.dto';
import { ListMerchantsDto } from './dto/request/list-merchants.dto';
import { UpdateMerchantDto } from './dto/request/update-merchant.dto';

describe('AdminMerchantsService', () => {
  const repository = {
    create: jest.fn(),
    list: jest.fn(),
    findById: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
  };
  const merchants = new AdminMerchantsService(repository as unknown as MerchantsRepository);
  const actor = { userId: 'actor-id' };
  const body = {
    name: '  Al Quoz Trading ',
    phoneCountryCode: '+971',
    phoneNumber: '04 123 4567',
    address: 'Al Quoz, Dubai',
    country: 'AE',
  };

  function parse<Dto>(metatype: Type<Dto>, value: unknown): Promise<Dto> {
    return new ValidationPipe({ transform: true }).transform(value, { type: 'body', metatype });
  }

  beforeEach(() => {
    jest.resetAllMocks();
    repository.create.mockResolvedValue({ id: 'merchant-id', deletedAt: null });
    repository.update.mockResolvedValue({ id: 'merchant-id' });
  });

  it('creates a merchant with a clean name and phone, and auto adjust off', async () => {
    const created = await merchants.create(await parse(CreateMerchantDto, body), actor);
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: 'actor-id',
        data: {
          ...body,
          name: 'Al Quoz Trading',
          phoneNumber: '41234567',
          taxNumber: null,
          autoAdjust: false,
        },
      }),
    );
    expect(created).not.toHaveProperty('deletedAt');
  });

  it.each([
    ['AE', '100 1234 5670 0003', '100123456700003'],
    ['KW', 'ab 1234', 'AB1234'],
    ['SA', '300000000000003', '300000000000003'],
    ['AE', '   ', null],
  ])('accepts the tax number of %s: "%s"', async (country, taxNumber, saved) => {
    await merchants.create(await parse(CreateMerchantDto, { ...body, country, taxNumber }), actor);
    expect(repository.create.mock.calls[0][0].data).toMatchObject({ country, taxNumber: saved });
  });

  it.each([
    ['AE', '12345', 'TRN must be 15 digits'],
    ['SA', 'A-1', 'VAT number must be 4 to 32 letters or digits'],
  ])('refuses the wrong tax number for %s: "%s"', async (country, taxNumber, message) => {
    const dto = await parse(CreateMerchantDto, { ...body, country, taxNumber });
    await expect(merchants.create(dto, actor)).rejects.toThrow(message);
    await expect(merchants.update('id', { country, taxNumber }, actor)).rejects.toThrow(message);
    expect(repository.create).not.toHaveBeenCalled();
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('refuses incomplete or unsupported values', async () => {
    for (const change of [
      { name: '   ' },
      { name: 'x'.repeat(201) },
      { address: undefined },
      { country: 'XX' },
      // Only the GCC countries are supported.
      { country: 'IN' },
      { phoneCountryCode: '+91' },
      { phoneCountryCode: '971' },
      { phoneNumber: '+97141234567' },
      { autoAdjust: 'yes' },
      { autoAdjust: null },
    ]) {
      await expect(parse(CreateMerchantDto, { ...body, ...change })).rejects.toThrow();
    }
  });

  it('updates only what is sent, with the paired fields together', async () => {
    await merchants.update('id', await parse(UpdateMerchantDto, { autoAdjust: true }), actor);
    expect(repository.update).toHaveBeenCalledWith(
      expect.objectContaining({ fields: ['autoAdjust'], data: { autoAdjust: true } }),
    );
    await expect(
      parse(UpdateMerchantDto, { country: 'AE', taxNumber: null }),
    ).resolves.toEqual({ country: 'AE', taxNumber: null });

    for (const change of [
      { country: 'SA' },
      { taxNumber: '100123456700003' },
      { taxNumber: null },
      { phoneNumber: '501234567' },
      { phoneCountryCode: '+966' },
      { name: null },
    ]) {
      await expect(parse(UpdateMerchantDto, change)).rejects.toThrow();
    }
    await expect(merchants.update('id', {}, actor)).rejects.toThrow('At least one field');
  });

  it('lists 20 per page unless told otherwise', async () => {
    repository.list.mockResolvedValue({ data: [], total: 0 });
    await expect(merchants.list(await parse(ListMerchantsDto, {}))).resolves.toEqual({
      items: [],
      page: 1,
      pageSize: 20,
      total: 0,
    });
    await merchants.list(await parse(ListMerchantsDto, { pagination: { page: 2 }, search: 'al' }));
    expect(repository.list).toHaveBeenLastCalledWith({ page: 2, pageSize: 20, search: 'al' });
    await expect(parse(ListMerchantsDto, { pagination: null })).rejects.toThrow();
  });

  it('says when the merchant does not exist', async () => {
    repository.findById.mockResolvedValue(null);
    repository.update.mockResolvedValue(null);
    repository.softDelete.mockResolvedValue(false);
    await expect(merchants.getById('id')).rejects.toBeInstanceOf(NotFoundException);
    await expect(merchants.update('id', { name: 'New' }, actor)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(merchants.delete('id', actor)).rejects.toBeInstanceOf(NotFoundException);
  });

  // PermissionsGuard allows a request when the decorator is missing.
  it('needs a permission for every endpoint', () => {
    const { prototype } = AdminMerchantsController;
    const needed = Object.fromEntries(
      Object.getOwnPropertyNames(prototype)
        .filter((name) => name !== 'constructor')
        .map((name) => [
          name,
          Reflect.getMetadata(
            REQUIRED_PERMISSIONS,
            prototype[name as keyof AdminMerchantsController],
          ),
        ]),
    );
    expect(needed).toEqual({
      list: ['merchants:read'],
      create: ['merchants:create'],
      getById: ['merchants:read'],
      update: ['merchants:update'],
      delete: ['merchants:delete'],
    });
  });
});
