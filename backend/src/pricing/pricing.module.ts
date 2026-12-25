import { Global, Module } from '@nestjs/common';
import { PlansModule } from '../plans/plans.module';
import { PricingController } from './pricing.controller';
import { PricingService } from './pricing.service';
import { RevenueService } from './revenue.service';

/** Global: checkout, commissions, cases, plans, promotions and the jobs board all read prices. */
@Global()
@Module({
  imports: [PlansModule],
  controllers: [PricingController],
  providers: [PricingService, RevenueService],
  exports: [PricingService, RevenueService],
})
export class PricingModule {}
