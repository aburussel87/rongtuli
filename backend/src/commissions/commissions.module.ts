import { Module } from '@nestjs/common';
import { OwnershipModule } from '../ownership/ownership.module';
import { ImageMulterModule } from '../storage/upload.options';
import { CommissionsController } from './commissions.controller';
import { CommissionsService } from './commissions.service';
import { DeadlinesService } from './deadlines.service';

@Module({
  imports: [ImageMulterModule, OwnershipModule],
  controllers: [CommissionsController],
  providers: [CommissionsService, DeadlinesService],
  exports: [CommissionsService, DeadlinesService],
})
export class CommissionsModule {}
