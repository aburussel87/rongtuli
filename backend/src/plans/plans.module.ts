import { Module } from '@nestjs/common';
import { PlansController } from './plans.controller';
import { FreePlanService } from './free-plan.service';
import { PlansService } from './plans.service';

@Module({ controllers: [PlansController], providers: [PlansService, FreePlanService], exports: [PlansService, FreePlanService] })
export class PlansModule {}
