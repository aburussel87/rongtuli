import { Global, Module } from '@nestjs/common';
import { ExperienceService } from './experience.service';

@Global()
@Module({ providers: [ExperienceService], exports: [ExperienceService] })
export class ExperienceModule {}
