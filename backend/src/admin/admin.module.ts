import { Module } from '@nestjs/common';
import { CommissionsModule } from '../commissions/commissions.module';
import { ShopModule } from '../shop/shop.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({ imports: [ShopModule, CommissionsModule], controllers: [AdminController], providers: [AdminService] })
export class AdminModule {}
