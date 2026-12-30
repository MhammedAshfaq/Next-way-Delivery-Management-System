import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SUCCESS_MESSAGES } from '../../../common/constants/messages.constants';
import { CurrentActor } from '../../../common/decorators/request-context.decorator';
import { ApiResult } from '../../../common/response/api-result.decorator';
import { ActorContext } from '../../../types/auth/request-context.types';
import { AccessTokenGuard } from '../../auth/guards/access-token.guard';
import { RequirePermissions } from '../../rbac/decorators/require-permissions.decorator';
import { PermissionsGuard } from '../../rbac/guards/permissions.guard';
import { AdminMerchantsService } from './admin-merchants.service';
import { CreateMerchantDto } from './dto/request/create-merchant.dto';
import { ListMerchantsDto } from './dto/request/list-merchants.dto';
import { UpdateMerchantDto } from './dto/request/update-merchant.dto';
import { MerchantListResponseDto } from './dto/response/merchant-list-response.dto';
import { MerchantResponseDto } from './dto/response/merchant-response.dto';

@ApiTags('admin / merchants')
@ApiBearerAuth()
@Controller('admin/merchants')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class AdminMerchantsController {
  constructor(private readonly adminMerchantsService: AdminMerchantsService) {}

  // A POST so the filters are a payload, like the user list.
  @Post('list')
  @RequirePermissions('merchants:read')
  @ApiResult({
    summary: 'List merchants, one page at a time',
    description: 'Send the page in `pagination`, and optionally `search`. Newest first.',
    message: SUCCESS_MESSAGES.MERCHANTS.LISTED,
    type: MerchantListResponseDto,
  })
  list(@Body() dto: ListMerchantsDto): Promise<MerchantListResponseDto> {
    return this.adminMerchantsService.list(dto);
  }

  @Post()
  @RequirePermissions('merchants:create')
  @ApiResult({
    summary: 'Create a merchant',
    description:
      'The merchant code, such as `MER-001000`, is given automatically. `country` decides the format of `taxNumber`. Two merchants may have the same name, phone, or tax number, because one company can have several branches.',
    status: HttpStatus.CREATED,
    message: SUCCESS_MESSAGES.MERCHANTS.CREATED,
    type: MerchantResponseDto,
  })
  create(
    @Body() dto: CreateMerchantDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<MerchantResponseDto> {
    return this.adminMerchantsService.create(dto, actor);
  }

  @Get(':id')
  @RequirePermissions('merchants:read')
  @ApiResult({
    summary: 'Get one merchant',
    message: SUCCESS_MESSAGES.MERCHANTS.RETRIEVED,
    type: MerchantResponseDto,
  })
  getById(@Param('id', ParseUUIDPipe) id: string): Promise<MerchantResponseDto> {
    return this.adminMerchantsService.getById(id);
  }

  @Patch(':id')
  @RequirePermissions('merchants:update')
  @ApiResult({
    summary: 'Update a merchant',
    description:
      'Send only the fields to change. Send `phoneCountryCode` with `phoneNumber`, and `country` with `taxNumber`. The merchant code cannot be changed.',
    message: SUCCESS_MESSAGES.MERCHANTS.UPDATED,
    type: MerchantResponseDto,
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMerchantDto,
    @CurrentActor() actor: ActorContext,
  ): Promise<MerchantResponseDto> {
    return this.adminMerchantsService.update(id, dto, actor);
  }

  @Delete(':id')
  @RequirePermissions('merchants:delete')
  @ApiResult({
    summary: 'Delete a merchant',
    description: 'It disappears from the list, but its record is kept.',
    message: SUCCESS_MESSAGES.MERCHANTS.DELETED,
  })
  delete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentActor() actor: ActorContext,
  ): Promise<void> {
    return this.adminMerchantsService.delete(id, actor);
  }
}
