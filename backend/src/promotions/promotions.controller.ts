import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { Audit } from '../audit/audit.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { RequirePermission, Staff } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { PlacementsService } from './placements.service';
import { AdminPromotionsQueryDto, CreateAdDto, PlacementQueryDto, PromoteDto, StopPromotionDto } from './promotions.dto';
import { PromotionsService } from './promotions.service';

@ApiTags('promotions')
@Controller()
export class PromotionsController {
  constructor(
    private readonly promotions: PromotionsService,
    private readonly placements: PlacementsService,
  ) {}

  /** What a page shows with a "Promoted" tag. */
  @Public()
  @Get('promotions')
  pick(@Query() q: PlacementQueryDto, @CurrentUser() viewer?: AuthUser) {
    return this.placements.pick(q, viewer);
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('promotions/:id/click')
  @HttpCode(204)
  click(@Param('id', ParseUUIDPipe) id: string) {
    return this.promotions.click(id);
  }

  @Get('promotions/mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.promotions.mine(user);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('promotions')
  promote(@CurrentUser() user: AuthUser, @Body() dto: PromoteDto) {
    return this.promotions.promote(user, dto);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('promotions/ads')
  @UseInterceptors(FileInterceptor('image'))
  createAd(@CurrentUser() user: AuthUser, @Body() dto: CreateAdDto, @UploadedFile() image?: Express.Multer.File) {
    return this.promotions.createAd(user, dto, image);
  }

  @Post('promotions/:id/stop')
  @HttpCode(200)
  stop(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.promotions.stop(user, id);
  }

  @Staff()
  @RequirePermission('promotions')
  @Get('admin/promotions')
  list(@Query() q: AdminPromotionsQueryDto) {
    return this.promotions.adminList(q);
  }

  @Staff()
  @RequirePermission('promotions')
  @Audit('Promotion', 'APPROVE')
  @Post('admin/promotions/:id/approve')
  @HttpCode(200)
  approve(@Param('id', ParseUUIDPipe) id: string) {
    return this.promotions.approve(id);
  }

  @Staff()
  @RequirePermission('promotions')
  @Audit('Promotion', 'REMOVE')
  @Post('admin/promotions/:id/take-down')
  @HttpCode(200)
  takeDown(@Param('id', ParseUUIDPipe) id: string, @Body() dto: StopPromotionDto) {
    return this.promotions.takeDown(id, dto);
  }
}
