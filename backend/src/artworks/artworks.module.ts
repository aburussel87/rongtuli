import { Module } from '@nestjs/common';
import { PlansModule } from '../plans/plans.module';
import { ImageMulterModule } from '../storage/upload.options';
import { AiDetectorService } from './ai-detector.service';
import { ArtworksController } from './artworks.controller';
import { ArtworkPicturesService } from './artwork-pictures.service';
import { ArtworkReviewService } from './artwork-review.service';
import { ArtworksService } from './artworks.service';
import { CommentsService } from './comments.service';
import { FeedService } from './feed.service';
import { LikeNoticesService } from './like-notices.service';
import { PicturesController } from './pictures.controller';

@Module({
  imports: [ImageMulterModule, PlansModule],
  controllers: [ArtworksController, PicturesController],
  providers: [AiDetectorService, ArtworkPicturesService, ArtworkReviewService, LikeNoticesService, ArtworksService, CommentsService, FeedService],
  exports: [ArtworksService, ArtworkPicturesService, ArtworkReviewService],
})
export class ArtworksModule {}
