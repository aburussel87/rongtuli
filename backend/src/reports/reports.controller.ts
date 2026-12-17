import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { Audit } from '../audit/audit.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission, Staff } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { CreateReportDto, ReportsQueryDto, ResolveReportDto } from './reports.dto';
import { ReportsService } from './reports.service';

@ApiTags('reports')
@Controller()
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('reports')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateReportDto) {
    return this.reports.create(user, dto);
  }

  @Staff()
  @RequirePermission('reports')
  @Get('admin/reports')
  list(@Query() q: ReportsQueryDto) {
    return this.reports.list(q);
  }

  @Staff()
  @RequirePermission('reports')
  @Get('admin/reports/:id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.reports.get(id);
  }

  @Staff()
  @RequirePermission('reports')
  @Audit('Report', 'RESOLVE')
  @Post('admin/reports/:id/resolve')
  @HttpCode(200)
  resolve(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ResolveReportDto) {
    return this.reports.resolve(user, id, dto);
  }
}
