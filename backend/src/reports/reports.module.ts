import { Global, Module } from '@nestjs/common';
import { JobBoardModule } from '../job-board/job-board.module';
import { ModerationService } from './moderation.service';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Global()
@Module({
  imports: [JobBoardModule],
  controllers: [ReportsController],
  providers: [ReportsService, ModerationService],
  exports: [ModerationService],
})
export class ReportsModule {}
