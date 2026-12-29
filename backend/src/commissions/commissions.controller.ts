import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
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
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { ReviewDto } from '../shop/dto/shop.dto';
import { CommissionsService } from './commissions.service';
import { DeadlinesService } from './deadlines.service';
import { AnswerDto, ChangesDto, CommissionsQueryDto, CreateCommissionDto, MoreTimeDto, PayCommissionDto, QuoteCommissionDto, ReasonDto, SentDto } from './dto/commission.dto';

@ApiTags('commissions')
@Controller()
export class CommissionsController {
  constructor(
    private readonly commissions: CommissionsService,
    private readonly deadlines: DeadlinesService,
  ) {}

  @Public()
  @Get('artists/:username/commission-info')
  info(@Param('username') username: string) {
    return this.commissions.requestInfo(username);
  }

  @Get('commissions')
  list(@CurrentUser() user: AuthUser, @Query() q: CommissionsQueryDto) {
    return this.commissions.list(user, q);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('commissions')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCommissionDto) {
    return this.commissions.create(user, dto);
  }

  @Get('commissions/:id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.commissions.get(user, id);
  }

  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FilesInterceptor('images', 5))
  @Post('commissions/:id/references')
  references(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.commissions.addReferences(user, id, files);
  }

  @Post('commissions/:id/quote')
  @HttpCode(200)
  quote(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: QuoteCommissionDto) {
    return this.commissions.quote(user, id, dto);
  }

  @Post('commissions/:id/decline')
  @HttpCode(200)
  decline(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ReasonDto) {
    return this.commissions.decline(user, id, dto.reason);
  }

  /** Accepts the quote and pays it. */
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('commissions/:id/accept')
  @HttpCode(200)
  accept(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PayCommissionDto) {
    return this.commissions.accept(user, id, dto.shipping);
  }

  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  @Post('commissions/:id/sketch')
  sketch(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @UploadedFile() file: Express.Multer.File) {
    return this.commissions.uploadSketch(user, id, file);
  }

  @Post('commissions/:id/approve-sketch')
  @HttpCode(200)
  approve(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.commissions.approveSketch(user, id);
  }

  @Post('commissions/:id/request-changes')
  @HttpCode(200)
  changes(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ChangesDto) {
    return this.commissions.requestChanges(user, id, dto);
  }

  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  @Post('commissions/:id/preview')
  preview(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @UploadedFile() file: Express.Multer.File, @Body() dto: SentDto) {
    return this.commissions.uploadPreview(user, id, file, dto);
  }

  @Post('commissions/:id/arrived')
  @HttpCode(200)
  arrived(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.commissions.markArrived(user, id);
  }

  @Post('commissions/:id/more-time')
  @HttpCode(200)
  moreTime(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: MoreTimeDto) {
    return this.deadlines.more(user, id, dto);
  }

  @Post('commissions/:id/more-time/answer')
  @HttpCode(200)
  answerTime(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AnswerDto) {
    return this.deadlines.answer(user, id, dto.grant);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('commissions/:id/confirm')
  @HttpCode(200)
  confirm(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.commissions.confirm(user, id);
  }

  @Post('commissions/:id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ReasonDto) {
    return this.commissions.cancel(user, id, dto.reason);
  }

  @Post('commissions/:id/review')
  review(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewDto) {
    return this.commissions.review(user, id, dto.rating, dto.body);
  }

  @Get('commissions/:id/assets/:assetId')
  async asset(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assetId', ParseUUIDPipe) assetId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { file, ext, filename, download } = await this.commissions.asset(user, id, assetId);
    const types: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', avif: 'image/avif' };
    res.setHeader('Content-Type', types[ext] ?? 'application/octet-stream');
    res.setHeader('Content-Disposition', `${download ? 'attachment' : 'inline'}; filename="${filename}"`);
    res.setHeader('Cache-Control', 'private, max-age=300');
    return new StreamableFile(file.buffer);
  }
}
