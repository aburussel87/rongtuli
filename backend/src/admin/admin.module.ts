import { Module } from '@nestjs/common';
import { ArtworksModule } from '../artworks/artworks.module';
import { CommissionsModule } from '../commissions/commissions.module';
import { ShopModule } from '../shop/shop.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({ imports: [ArtworksModule, ShopModule, CommissionsModule], controllers: [AdminController], providers: [AdminService] })
export class AdminModule {}
