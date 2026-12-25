import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { Audit } from '../audit/audit.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { RequirePermission, Staff } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { AdminJobsQueryDto, ApplyDto, CreateJobDto, JobsQueryDto, RemoveJobDto } from './job-board.dto';
import { JobBoardService } from './job-board.service';
import { JobModerationService } from './job-moderation.service';

@ApiTags('jobs')
@Controller()
export class JobBoardController {
  constructor(
    private readonly jobs: JobBoardService,
    private readonly moderation: JobModerationService,
  ) {}

  @Public()
  @Get('jobs')
  list(@Query() q: JobsQueryDto) {
    return this.jobs.list(q);
  }

  @Get('jobs/mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.jobs.mine(user);
  }

  @Public()
  @Get('jobs/:id')
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() viewer?: AuthUser) {
    return this.jobs.get(id, viewer);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('jobs')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateJobDto) {
    return this.jobs.create(user, dto);
  }

  @Post('jobs/:id/close')
  @HttpCode(200)
  close(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.jobs.close(user, id);
  }

  @Post('jobs/:id/reopen')
  @HttpCode(200)
  reopen(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.jobs.reopen(user, id);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('jobs/:id/apply')
  apply(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ApplyDto) {
    return this.jobs.apply(user, id, dto);
  }

  @Post('jobs/:id/withdraw')
  @HttpCode(200)
  withdraw(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.jobs.withdraw(user, id);
  }

  @Post('jobs/:id/applications/:applicationId/choose')
  @HttpCode(200)
  hire(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('applicationId', ParseUUIDPipe) applicationId: string) {
    return this.jobs.hire(user, id, applicationId);
  }

  @Staff()
  @RequirePermission('jobs')
  @Get('admin/jobs')
  adminList(@Query() q: AdminJobsQueryDto) {
    return this.moderation.list(q);
  }

  @Staff()
  @RequirePermission('jobs')
  @Audit('Job', 'REMOVE')
  @Post('admin/jobs/:id/remove')
  @HttpCode(200)
  remove(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RemoveJobDto) {
    return this.moderation.remove(id, dto.note);
  }
}
