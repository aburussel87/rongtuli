import { BadRequestException, Body, Controller, Delete, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { CheckoutService } from './checkout.service';
import {
  CancelDto,
  CartAddDto,
  CartUpdateDto,
  CheckoutDto,
  OrdersQueryDto,
  QuoteDto,
  ReviewDto,
  ShipOrderDto,
} from './dto/shop.dto';
import { OrdersService } from './orders.service';

@ApiTags('shop')
@Controller()
export class ShopController {
  constructor(
    private readonly checkout: CheckoutService,
    private readonly orders: OrdersService,
  ) {}

  @Get('cart')
  cart(@CurrentUser() user: AuthUser) {
    return this.checkout.cart(user);
  }

  @Post('cart')
  add(@CurrentUser() user: AuthUser, @Body() dto: CartAddDto) {
    return this.checkout.addToCart(user, dto.listingId, dto.quantity);
  }

  @Patch('cart/:id')
  updateCart(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CartUpdateDto) {
    return this.checkout.updateCart(user, id, dto.quantity);
  }

  @Delete('cart/:id')
  removeCart(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.checkout.removeFromCart(user, id);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('checkout/quote')
  @HttpCode(200)
  quote(@CurrentUser() user: AuthUser, @Body() dto: QuoteDto) {
    return this.checkout.quote(user, dto);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('checkout')
  pay(
    @CurrentUser() user: AuthUser,
    @Body() dto: CheckoutDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    if (idempotencyKey !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
      throw new BadRequestException('Idempotency-Key must be a UUID');
    }
    return this.checkout.checkout(user, dto, idempotencyKey);
  }

  @Get('orders')
  purchases(@CurrentUser() user: AuthUser, @Query() q: OrdersQueryDto) {
    return this.orders.purchases(user, q);
  }

  @Get('studio/orders')
  sales(@CurrentUser() user: AuthUser, @Query() q: OrdersQueryDto) {
    return this.orders.sales(user, q);
  }

  @Get('orders/:id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.get(user, id);
  }

  @Post('orders/:id/ship')
  @HttpCode(200)
  ship(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ShipOrderDto) {
    return this.orders.ship(user, id, dto);
  }

  @Post('orders/:id/delivered')
  @HttpCode(200)
  delivered(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.markDelivered(user, id);
  }

  @Post('orders/:id/confirm')
  @HttpCode(200)
  confirm(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.confirm(user, id);
  }

  @Post('orders/:id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CancelDto) {
    return this.orders.cancelBySeller(user, id, dto.reason);
  }

  @Post('orders/:id/review')
  review(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewDto) {
    return this.orders.review(user, id, dto);
  }
}
