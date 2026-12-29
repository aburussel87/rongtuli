import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Res, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { NewBackupDto, NewEnvelopeDto, NewKeysDto, NewOriginalDto, ProofDto, ReplaceKeysDto } from './dto/ownership.dto';
import { MemberKeysService } from './member-keys.service';
import { OriginalsService } from './originals.service';
import { TransfersService } from './transfers.service';

const FEW = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('ownership')
@Controller()
export class OwnershipController {
  constructor(
    private readonly keys: MemberKeysService,
    private readonly originals: OriginalsService,
    private readonly transfers: TransfersService,
  ) {}

  @Get('me/keys')
  myKeys(@CurrentUser() user: AuthUser) {
    return this.keys.mine(user);
  }

  @Throttle(FEW)
  @Post('me/keys')
  async createKeys(@CurrentUser() user: AuthUser, @Body() dto: NewKeysDto) {
    const mine = await this.keys.create(user, dto);
    await this.transfers.keysReady(user);
    return mine;
  }

  @Throttle(FEW)
  @Put('me/keys/backup')
  newBackup(@CurrentUser() user: AuthUser, @Body() dto: NewBackupDto) {
    return this.keys.newBackup(user, dto);
  }

  /** Emails a code: being signed in is not enough to replace keys. */
  @Throttle(FEW)
  @Post('me/keys/replace-code')
  @HttpCode(200)
  async sendCode(@CurrentUser() user: AuthUser) {
    await this.keys.sendCode(user);
    return { ok: true };
  }

  @Throttle(FEW)
  @Post('me/keys/replace')
  @HttpCode(200)
  async replaceKeys(@CurrentUser() user: AuthUser, @Body() dto: ReplaceKeysDto) {
    const mine = await this.keys.replace(user, dto);
    await this.transfers.keysReady(user);
    return mine;
  }

  @Throttle(FEW)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  @Post('artworks/:id/original')
  addOriginal(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: NewOriginalDto, @UploadedFile() file: Express.Multer.File | undefined) {
    return this.originals.add(user, id, dto, file);
  }

  @Get('artworks/:id/original')
  original(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.originals.forOwner(user, id);
  }

  @Throttle(FEW)
  @Post('originals/:id/file')
  @HttpCode(200)
  async file(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ProofDto, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    return new StreamableFile(await this.originals.file(user, id, dto.proof), { type: 'application/octet-stream' });
  }

  @Throttle(FEW)
  @Put('originals/:id/envelope')
  newEnvelope(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: NewEnvelopeDto) {
    return this.originals.newEnvelope(user, id, dto);
  }
}
