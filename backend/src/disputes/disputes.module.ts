import { Module } from '@nestjs/common';
import { CommissionsModule } from '../commissions/commissions.module';
import { ShopModule } from '../shop/shop.module';
import { MessageFilesMulterModule } from '../storage/upload.options';
import { DisputesController } from './disputes.controller';
import { DisputesService } from './disputes.service';

@Module({ imports: [ShopModule, CommissionsModule, MessageFilesMulterModule], controllers: [DisputesController], providers: [DisputesService] })
export class DisputesModule {}
