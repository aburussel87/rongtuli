import { Module } from '@nestjs/common';
import { CommissionsModule } from '../commissions/commissions.module';
import { CreditsModule } from '../credits/credits.module';
import { JobBoardController } from './job-board.controller';
import { JobBoardService } from './job-board.service';
import { JobModerationService } from './job-moderation.service';

@Module({
  imports: [CommissionsModule, CreditsModule],
  controllers: [JobBoardController],
  providers: [JobBoardService, JobModerationService],
  exports: [JobModerationService],
})
export class JobBoardModule {}
