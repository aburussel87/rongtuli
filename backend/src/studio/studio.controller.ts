import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { PayoutsService } from '../payouts/payouts.service';
import { StudioService } from './studio.service';

@ApiTags('studio')
@Controller('studio')
export class StudioController {
  constructor(
    private readonly studio: StudioService,
    private readonly payouts: PayoutsService,
  ) {}

  @Get('summary')
  summary(@CurrentUser() user: AuthUser) {
    return this.studio.summary(user);
  }

  @Get('payouts')
  myPayouts(@CurrentUser() user: AuthUser, @Query() q: PaginationQueryDto) {
    return this.payouts.mine(user.id, q.page, q.limit);
  }
}
