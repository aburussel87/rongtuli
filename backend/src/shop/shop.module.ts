import { Module } from '@nestjs/common';
import { ArtworksModule } from '../artworks/artworks.module';
import { CheckoutService } from './checkout.service';
import { OrdersService } from './orders.service';
import { ShopController } from './shop.controller';

@Module({
  imports: [ArtworksModule],
  controllers: [ShopController],
  providers: [CheckoutService, OrdersService],
  exports: [OrdersService],
})
export class ShopModule {}
