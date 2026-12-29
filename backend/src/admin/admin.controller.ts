import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Audit } from '../audit/audit.decorator';
import { ArtworkReviewService } from '../artworks/artwork-review.service';
import { CommissionsService } from '../commissions/commissions.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission, Staff } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { PayoutsService } from '../payouts/payouts.service';
import { OrdersQueryDto } from '../shop/dto/shop.dto';
import { OrdersService } from '../shop/orders.service';
import {
  ApproveArtworkDto,
  AdminArtworksQueryDto,
  AdminCommissionsQueryDto,
  AdminPayoutsQueryDto,
  AdminUsersQueryDto,
  COMMISSION_GROUPS,
  DiscountCodeDto,
  ModerateUserDto,
  NoteDto,
  UpdateDiscountCodeDto,
} from './admin.dto';
import { AdminService } from './admin.service';

/**
 * Staff panel API. Moderators handle members, artworks and reports; admins also handle money
 * (orders, disputes, payouts, discount codes, settings). The super admin passes every check.
 */
@ApiTags('admin')
@Staff()
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly review: ArtworkReviewService,
    private readonly orders: OrdersService,
    private readonly commissions: CommissionsService,
    private readonly payouts: PayoutsService,
  ) {}

  @Get('dashboard')
  dashboard() {
    return this.admin.dashboard();
  }

  @RequirePermission('members')
  @Get('users')
  users(@Query() q: AdminUsersQueryDto) {
    return this.admin.users(q);
  }

  @RequirePermission('members')
  @Get('users/:id')
  user(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.user(id);
  }

  @RequirePermission('members')
  @Audit('User', 'MODERATE')
  @Post('users/:id/moderate')
  @HttpCode(200)
  moderate(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateUserDto) {
    return this.admin.moderate(actor, id, dto);
  }

  @RequirePermission('artworks')
  @Get('artworks')
  artworks(@Query() q: AdminArtworksQueryDto) {
    return this.admin.artworks(q);
  }

  /** Work waiting for a check: it goes public. */
  @RequirePermission('artworks')
  @Audit('Artwork', 'APPROVE')
  @Post('artworks/:id/approve')
  @HttpCode(200)
  approveArtwork(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ApproveArtworkDto) {
    return this.review.approve(actor, id, dto.pictures);
  }

  /** How likely the AI detector finds it AI-generated, in percent. Decides nothing. */
  @RequirePermission('artworks')
  @Post('artworks/:id/ai-check')
  @HttpCode(200)
  aiCheckArtwork(@Param('id', ParseUUIDPipe) id: string) {
    return this.review.askAi(id);
  }

  /** It goes back to the artist's drafts with the note. */
  @RequirePermission('artworks')
  @Audit('Artwork', 'DECLINE')
  @Post('artworks/:id/decline')
  @HttpCode(200)
  declineArtwork(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: NoteDto) {
    return this.review.decline(actor, id, dto.note);
  }

  @RequirePermission('artworks')
  @Audit('Artwork', 'REMOVE')
  @Post('artworks/:id/remove')
  @HttpCode(200)
  removeArtwork(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: NoteDto) {
    return this.admin.setArtworkStatus(actor, id, 'REMOVED', dto.note);
  }

  @RequirePermission('artworks')
  @Audit('Artwork', 'RESTORE')
  @Post('artworks/:id/restore')
  @HttpCode(200)
  restoreArtwork(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: NoteDto) {
    return this.admin.setArtworkStatus(actor, id, 'PUBLISHED', dto.note);
  }

  @RequirePermission('reports')
  @Audit('Comment', 'HIDE')
  @Post('comments/:id/hide')
  @HttpCode(200)
  hideComment(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.hideComment(id);
  }

  @RequirePermission('orders')
  @Get('orders')
  listOrders(@CurrentUser() actor: AuthUser, @Query() q: OrdersQueryDto) {
    return this.orders.adminList(q, actor);
  }

  @RequirePermission('orders')
  @Get('orders/:id')
  order(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.get(actor, id);
  }

  @RequirePermission('orders')
  @Audit('Order', 'DELIVERED')
  @Post('orders/:id/mark-delivered')
  @HttpCode(200)
  markDelivered(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.markDelivered(actor, id);
  }

  @RequirePermission('orders.refund')
  @Audit('Order', 'REFUND')
  @Post('orders/:id/refund')
  @HttpCode(200)
  refund(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: NoteDto) {
    return this.orders.adminRefund(actor, id, dto.note);
  }

  @RequirePermission('commissions')
  @Get('commissions')
  listCommissions(@Query() q: AdminCommissionsQueryDto) {
    return this.commissions.adminList(q.page, q.limit, q.group && COMMISSION_GROUPS[q.group]);
  }

  @RequirePermission('commissions')
  @Get('commissions/:id')
  commission(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.commissions.get(actor, id);
  }

  @RequirePermission('payouts')
  @Get('payouts')
  listPayouts(@Query() q: AdminPayoutsQueryDto) {
    return this.payouts.adminList(q.status, q.page, q.limit);
  }

  @RequirePermission('payouts')
  @Audit('Payout', 'RELEASE')
  @Post('payouts/release-due')
  @HttpCode(200)
  async releaseDue() {
    const released = await this.payouts.releaseDue();
    return { name: `${released} payout(s)`, released };
  }

  @RequirePermission('discounts')
  @Get('discount-codes')
  discountCodes() {
    return this.admin.discountCodes();
  }

  @RequirePermission('discounts')
  @Audit('DiscountCode')
  @Post('discount-codes')
  createDiscount(@Body() dto: DiscountCodeDto) {
    return this.admin.createDiscount(dto);
  }

  @RequirePermission('discounts')
  @Audit('DiscountCode')
  @Patch('discount-codes/:id')
  updateDiscount(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateDiscountCodeDto) {
    return this.admin.updateDiscount(id, dto);
  }

  @RequirePermission('discounts')
  @Audit('DiscountCode')
  @Delete('discount-codes/:id')
  deleteDiscount(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.deleteDiscount(id);
  }
}
