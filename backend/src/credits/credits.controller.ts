import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { Audit } from '../audit/audit.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission, Staff } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { BuyCreditsDto, CreditPackDto, GrantCreditsDto, UpdateCreditPackDto } from './credits.dto';
import { CreditsService } from './credits.service';

@ApiTags('credits')
@Controller()
export class CreditsController {
  constructor(private readonly credits: CreditsService) {}

  @Get('credits')
  mine(@CurrentUser() user: AuthUser) {
    return this.credits.mine(user);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('credits/buy')
  @HttpCode(200)
  buy(@CurrentUser() user: AuthUser, @Body() dto: BuyCreditsDto) {
    return this.credits.buy(user, dto.packId, dto.clientId);
  }

  @Staff()
  @RequirePermission('pricing')
  @Get('admin/credit-packs')
  packs() {
    return this.credits.packs();
  }

  @Staff()
  @RequirePermission('pricing')
  @Audit('CreditPack')
  @Post('admin/credit-packs')
  create(@Body() dto: CreditPackDto) {
    return this.credits.createPack(dto);
  }

  @Staff()
  @RequirePermission('pricing')
  @Audit('CreditPack')
  @Patch('admin/credit-packs/:id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCreditPackDto) {
    return this.credits.updatePack(id, dto);
  }

  @Staff()
  @RequirePermission('pricing')
  @Audit('CreditPack')
  @Delete('admin/credit-packs/:id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.credits.deletePack(id);
  }

  @Staff()
  @RequirePermission('pricing')
  @Audit('Credits', 'GRANT')
  @Post('admin/users/:id/credits')
  @HttpCode(200)
  grant(@Param('id', ParseUUIDPipe) id: string, @Body() dto: GrantCreditsDto) {
    return this.credits.grant(id, dto.credits, dto.note);
  }
}
