import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Audit } from '../audit/audit.decorator';
import { Public } from '../common/decorators/public.decorator';
import { RequirePermission, Staff } from '../common/decorators/roles.decorator';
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
    return { ...(await this.pricing.publicPrices()), revenue: await this.revenue.last30Days() };
  }

  @Staff()
  @RequirePermission('pricing')
  @Audit('Pricing')
  @Put('admin/pricing')
  async update(@Body() dto: UpdatePricingDto) {
    await this.pricing.update(dto);
    // A new price or launch day can pause or bring back artists straight away.
    await this.plans.sync();
    return { ...(await this.pricing.publicPrices()), name: `Prices: ${Object.keys(dto).join(', ')}` };
  }
}
