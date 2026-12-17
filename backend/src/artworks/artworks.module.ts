import { Module } from '@nestjs/common';
import { ImageMulterModule } from '../storage/upload.options';
import { ArtworksController } from './artworks.controller';
import { ArtworksService } from './artworks.service';
import { CommentsService } from './comments.service';

@Module({
  imports: [ImageMulterModule],
  controllers: [ArtworksController],
  providers: [ArtworksService, CommentsService],
  exports: [ArtworksService],
})
export class ArtworksModule {}
