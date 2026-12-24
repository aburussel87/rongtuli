import { Module } from '@nestjs/common';
import { ImageMulterModule } from '../storage/upload.options';
import { ArtworksController } from './artworks.controller';
import { ArtworksService } from './artworks.service';
import { CommentsService } from './comments.service';
import { FeedService } from './feed.service';
import { LikeNoticesService } from './like-notices.service';

@Module({
  imports: [ImageMulterModule],
  controllers: [ArtworksController],
  providers: [LikeNoticesService, ArtworksService, CommentsService, FeedService],
  exports: [ArtworksService],
})
export class ArtworksModule {}
