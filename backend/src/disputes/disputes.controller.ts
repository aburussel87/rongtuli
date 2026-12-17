import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Audit } from '../audit/audit.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission, Staff } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { DecideDisputeDto, DisputesQueryDto, OpenDisputeDto } from './disputes.dto';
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
