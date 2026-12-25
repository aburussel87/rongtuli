import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Audit } from '../audit/audit.decorator';
import { Public } from '../common/decorators/public.decorator';
import { RequirePermission, Staff } from '../common/decorators/roles.decorator';
import { RealtimeService } from '../realtime/realtime.service';
import { PlansService } from '../plans/plans.service';
import { UpdatePricingDto } from './pricing.dto';
import { PricingService } from './pricing.service';
import { RevenueService } from './revenue.service';

@ApiTags('pricing')
@Controller()
export class PricingController {
  constructor(
    private readonly pricing: PricingService,
    private readonly revenue: RevenueService,
    private readonly plans: PlansService,
    private readonly realtime: RealtimeService,
  ) {}

  @Public()
  @Get('pricing')
  get() {
    return this.pricing.publicPrices();
  }

  @Staff()
  @RequirePermission('pricing')
  @Get('admin/pricing')
  async getAdmin() {
    return { ...(await this.pricing.adminPrices()), revenue: await this.revenue.last30Days() };
  }

  @Staff()
  @RequirePermission('pricing')
  @Audit('Pricing')
  @Put('admin/pricing')
  async update(@Body() dto: UpdatePricingDto) {
    await this.pricing.update(dto);
    this.realtime.pricesChanged(await this.pricing.publicPrices());
    // A new price or launch day can pause or bring back artists straight away.
    await this.plans.sync();
    return { ...(await this.pricing.adminPrices()), name: `Prices: ${changedNames(dto).join(', ')}` };
  }
}

/** For the activity log: "jobDayCents, free jobDayCents, compare jobDayCents" */
const changedNames = ({ free, compare, ...prices }: UpdatePricingDto) => [
  ...namesIn(prices),
  ...namesIn(free ?? {}).map((k) => `free ${k}`),
  ...namesIn(compare ?? {}).map((k) => `compare ${k}`),
];
const namesIn = (o: object) => Object.entries(o).flatMap(([k, v]) => (v === undefined ? [] : [k]));
