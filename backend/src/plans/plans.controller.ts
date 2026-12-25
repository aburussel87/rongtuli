import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { Audit } from '../audit/audit.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission, Staff } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { GrantDaysDto, KeepArtworksDto, PlansQueryDto } from './plans.dto';
import { PlansService } from './plans.service';

@ApiTags('plans')
@Controller()
export class PlansController {
  constructor(private readonly plans: PlansService) {}

  @Get('plan')
  mine(@CurrentUser() user: AuthUser) {
    return this.plans.mine(user);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('plan/pay')
  @HttpCode(200)
  pay(@CurrentUser() user: AuthUser) {
    return this.plans.pay(user);
  }

  @Post('plan/keep')
  @HttpCode(200)
  keep(@CurrentUser() user: AuthUser, @Body() dto: KeepArtworksDto) {
    return this.plans.keep(user, dto.artworkIds);
  }

  @Post('plan/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: AuthUser) {
    return this.plans.cancel(user);
  }

  @Post('plan/resume')
  @HttpCode(200)
  resume(@CurrentUser() user: AuthUser) {
    return this.plans.resume(user);
  }

  @Staff()
  @RequirePermission('pricing')
  @Get('admin/plans')
  list(@Query() q: PlansQueryDto) {
    return this.plans.adminList(q);
  }

  @Staff()
  @RequirePermission('pricing')
  @Audit('Plan', 'GRANT')
  @Post('admin/plans/:id/grant')
  @HttpCode(200)
  grant(@Param('id', ParseUUIDPipe) id: string, @Body() dto: GrantDaysDto) {
    return this.plans.grantDays(id, dto.days);
  }
}
