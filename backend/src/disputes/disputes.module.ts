import { Module } from '@nestjs/common';
import { ShopModule } from '../shop/shop.module';
import { DisputesController } from './disputes.controller';
import { DisputesService } from './disputes.service';

@Module({ imports: [ShopModule], controllers: [DisputesController], providers: [DisputesService] })
export class DisputesModule {}
