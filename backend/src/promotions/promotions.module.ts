import { Module } from '@nestjs/common';
import { ImageMulterModule } from '../storage/upload.options';
import { PlacementsService } from './placements.service';
import { PromotionsController } from './promotions.controller';
import { PromotionsService } from './promotions.service';

@Module({ imports: [ImageMulterModule], controllers: [PromotionsController], providers: [PromotionsService, PlacementsService] })
export class PromotionsModule {}
