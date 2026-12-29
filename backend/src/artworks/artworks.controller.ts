import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { ArtworkPicturesService } from './artwork-pictures.service';
import { ArtworksService } from './artworks.service';
import { CommentsService } from './comments.service';
import { FeedService } from './feed.service';
import { CommentDto, CreateArtworkDto, ExploreQueryDto, FeedQueryDto, MyArtworksQueryDto, UpdateArtworkDto } from './dto/artwork.dto';
import { PicturePreviewDto } from './dto/picture-preview.dto';

@ApiTags('artworks')
@Controller()
export class ArtworksController {
  constructor(
    private readonly artworks: ArtworksService,
    private readonly comments: CommentsService,
    private readonly feed: FeedService,
    private readonly pictures: ArtworkPicturesService,
  ) {}

  @Public()
  @Get('artworks')
  explore(@Query() q: ExploreQueryDto, @CurrentUser() viewer?: AuthUser) {
    return this.artworks.explore(q, viewer);
  }

  @Public()
  @Get('feed')
  home(@Query() q: FeedQueryDto, @CurrentUser() viewer?: AuthUser) {
    return this.feed.feed(q, viewer);
  }

  @Public()
  @Get('artworks/trending')
  trending(@CurrentUser() viewer?: AuthUser) {
    return this.artworks.trending(6, viewer);
  }

  @Get('me/artworks')
  mine(@CurrentUser() user: AuthUser, @Query() q: MyArtworksQueryDto) {
    return this.artworks.mine(user, q);
  }

  @Get('me/saved')
  saved(@CurrentUser() user: AuthUser, @Query() q: PaginationQueryDto) {
    return this.artworks.saved(user, q.page, q.limit);
  }

  /** Accepts either the artwork's id or its slug. */
  @Public()
  @Get('artworks/:idOrSlug')
  detail(@Param('idOrSlug') idOrSlug: string, @CurrentUser() viewer?: AuthUser) {
    return this.artworks.detail(idOrSlug, viewer);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('artworks')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateArtworkDto) {
    return this.artworks.create(user, dto);
  }

  /** Shows an artist what visitors would get, while they choose size, quality and watermark. */
  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @Post('artworks/picture-preview')
  @HttpCode(200)
  async picturePreview(
    @CurrentUser() user: AuthUser,
    @Body() { paid, imageId, ...settings }: PicturePreviewDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const source = file ?? (imageId ? { imageId } : null);
    if (!source) throw new BadRequestException('Choose a picture first');
    const picture = await this.pictures.preview(user, settings, paid, source);
    res.setHeader('Cache-Control', 'no-store');
    return new StreamableFile(picture, { type: 'image/webp' });
  }

  @Patch('artworks/:id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateArtworkDto) {
    return this.artworks.update(user, id, dto);
  }

  @Delete('artworks/:id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.artworks.remove(user, id);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiConsumes('multipart/form-data')
  // Older apps can send up to 8: the service answers those with a clear message.
  @UseInterceptors(FilesInterceptor('images', 8))
  @Post('artworks/:id/images')
  addImages(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.artworks.addImages(user, id, files);
  }

  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  @Post('artworks/:id/download-file')
  setDownloadFile(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.artworks.setDownloadFile(user, id, file);
  }

  @Delete('artworks/:id/images/:imageId')
  removeImage(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ) {
    return this.artworks.removeImage(user, id, imageId);
  }

  @Post('artworks/:id/images/:imageId/cover')
  @HttpCode(200)
  makeCover(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ) {
    return this.artworks.makeCover(user, id, imageId);
  }

  @Post('artworks/:id/publish')
  @HttpCode(200)
  publish(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.artworks.publish(user, id);
  }

  @Post('artworks/:id/unpublish')
  @HttpCode(200)
  unpublish(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.artworks.unpublish(user, id);
  }

  @Post('artworks/:id/like')
  @HttpCode(200)
  like(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.artworks.setLike(user, id, true);
  }

  @Delete('artworks/:id/like')
  unlike(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.artworks.setLike(user, id, false);
  }

  @Post('artworks/:id/save')
  @HttpCode(200)
  save(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.artworks.setSave(user, id, true);
  }

  @Delete('artworks/:id/save')
  unsave(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.artworks.setSave(user, id, false);
  }

  /** The public picture as a file, when the artist allows it. */
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('artworks/:id/images/:imageId/download')
  async downloadPicture(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() viewer?: AuthUser,
  ) {
    const { buffer, filename } = await this.pictures.download(id, imageId, viewer);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'image/jpeg');
    return new StreamableFile(buffer);
  }

  @Get('artworks/:id/download')
  async download(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { file, filename } = await this.artworks.download(user, id);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/octet-stream');
    return new StreamableFile(file);
  }

  @Public()
  @Get('artworks/:id/comments')
  listComments(@Param('id', ParseUUIDPipe) id: string, @Query() q: PaginationQueryDto) {
    return this.comments.list(id, q.page, q.limit);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('artworks/:id/comments')
  addComment(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CommentDto) {
    return this.comments.create(user, id, dto.body);
  }

  @Delete('comments/:id')
  removeComment(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.comments.remove(user, id);
  }
}
