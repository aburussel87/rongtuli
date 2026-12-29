import { Module } from '@nestjs/common';
import { ArtworksModule } from '../artworks/artworks.module';
import { CommissionsModule } from '../commissions/commissions.module';
import { AuthModule } from '../auth/auth.module';
import { PlansModule } from '../plans/plans.module';
import { ShopModule } from '../shop/shop.module';
import { JobsService } from './jobs.service';

@Module({ imports: [AuthModule, PlansModule, CommissionsModule, ShopModule, ArtworksModule], providers: [JobsService], exports: [JobsService] })
export class JobsModule {}
