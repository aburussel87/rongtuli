import { Global, Module } from '@nestjs/common';
import { ModerationService } from './moderation.service';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Global()
@Module({
  controllers: [ReportsController],
  providers: [ReportsService, ModerationService],
  exports: [ModerationService],
})
export class ReportsModule {}
