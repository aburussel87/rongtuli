import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Res, StreamableFile, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Audit } from '../audit/audit.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission, Staff } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { sendPrivateFile } from '../common/utils/private-file';
import { MAX_MESSAGE_FILES } from '../storage/upload.options';
import { DecideDisputeDto, DisputesQueryDto, EvidenceDto, OpenDisputeDto } from './disputes.dto';
import { DisputesService } from './disputes.service';

@ApiTags('disputes')
@Controller()
export class DisputesController {
  constructor(private readonly disputes: DisputesService) {}

  @Post('disputes')
  open(@CurrentUser() user: AuthUser, @Body() dto: OpenDisputeDto) {
    return this.disputes.open(user, dto);
  }

  @Get('disputes')
  mine(@CurrentUser() user: AuthUser) {
    return this.disputes.mine(user);
  }

  @Get('disputes/:id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.disputes.get(user, id);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('disputes/:id/evidence')
  @UseInterceptors(FilesInterceptor('files', MAX_MESSAGE_FILES))
  addEvidence(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EvidenceDto,
    @UploadedFiles() files: Express.Multer.File[] = [],
  ) {
    return this.disputes.addEvidence(user, id, dto.body ?? '', files);
  }

  @Get('disputes/:id/files/:fileId')
  async file(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    return sendPrivateFile(res, await this.disputes.evidenceFile(user, id, fileId));
  }

  @Staff()
  @RequirePermission('disputes')
  @Get('admin/disputes')
  list(@Query() q: DisputesQueryDto) {
    return this.disputes.list(q);
  }

  @Staff()
  @RequirePermission('disputes.decide')
  @Audit('Dispute', 'DECIDE')
  @Post('admin/disputes/:id/decide')
  @HttpCode(200)
  decide(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: DecideDisputeDto) {
    return this.disputes.decide(user, id, dto);
  }
}
