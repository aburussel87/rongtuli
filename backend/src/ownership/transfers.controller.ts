import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Res, StreamableFile } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { AcceptDto, AskDto, OfferDto, PriceDto, ShareDto, UsernameDto } from './dto/ownership.dto';
import { OriginalsService } from './originals.service';
import { RequestsService } from './requests.service';
import { TransfersService } from './transfers.service';
import { ViewersService } from './viewers.service';

const FEW = { default: { limit: 20, ttl: 60_000 } };
const locked = (res: Response, file: Buffer) => {
  res.setHeader('Cache-Control', 'no-store');
  return new StreamableFile(file, { type: 'application/octet-stream' });
};

@ApiTags('ownership')
@Controller()
export class TransfersController {
  constructor(
    private readonly originals: OriginalsService,
    private readonly transfers: TransfersService,
    private readonly viewers: ViewersService,
    private readonly requests: RequestsService,
  ) {}

  // ───────────── Transfers ─────────────

  /** Finds the paid transfer to this person, and refuses anybody else. */
  @Throttle(FEW)
  @Get('originals/:id/transfer')
  toUsername(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Query() q: UsernameDto) {
    return this.transfers.toUsername(user, id, q.username);
  }

  @Get('transfers/:id')
  transfer(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.transfers.get(user, id);
  }

  @Throttle(FEW)
  @Post('transfers/:id/offer')
  @HttpCode(200)
  offer(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: OfferDto) {
    return this.transfers.offer(user, id, dto);
  }

  @Throttle(FEW)
  @Post('transfers/:id/file')
  @HttpCode(200)
  async offeredFile(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response) {
    return locked(res, await this.transfers.file(user, id));
  }

  @Throttle(FEW)
  @Post('transfers/:id/accept')
  @HttpCode(200)
  accept(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AcceptDto) {
    return this.transfers.accept(user, id, dto);
  }

  @Get('artworks/:id/ownership')
  history(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.originals.history(user, id);
  }

  // ───────────── Looking without owning ─────────────

  @Get('originals/:id/viewers')
  viewersOf(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.viewers.list(user, id);
  }

  @Throttle(FEW)
  @Get('originals/:id/viewers/keys')
  keysOf(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Query() q: UsernameDto) {
    return this.viewers.keysOf(user, id, q.username);
  }

  @Throttle(FEW)
  @Put('originals/:id/viewers')
  share(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ShareDto) {
    return this.viewers.share(user, id, dto);
  }

  @Delete('originals/:id/viewers/:userId')
  stopSharing(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('userId', ParseUUIDPipe) userId: string) {
    return this.viewers.stop(user, id, userId);
  }

  @Get('artworks/:id/shared-original')
  shared(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.viewers.shared(user, id);
  }

  @Throttle(FEW)
  @Post('originals/:id/shared-file')
  @HttpCode(200)
  async sharedFile(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response) {
    return locked(res, await this.viewers.file(user, id));
  }

  // ───────────── Asking in a chat ─────────────

  @Throttle(FEW)
  @Post('artworks/:id/ownership-request')
  ask(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AskDto) {
    return this.requests.ask(user, id, dto);
  }

  @Get('ownership-requests/:id')
  request(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.requests.get(user, id);
  }

  @Throttle(FEW)
  @Put('ownership-requests/:id/price')
  price(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PriceDto) {
    return this.requests.price(user, id, dto.priceCents);
  }

  @Post('ownership-requests/:id/decline')
  @HttpCode(200)
  decline(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.requests.decline(user, id);
  }

  @Post('ownership-requests/:id/withdraw')
  @HttpCode(200)
  withdraw(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.requests.withdraw(user, id);
  }
}
