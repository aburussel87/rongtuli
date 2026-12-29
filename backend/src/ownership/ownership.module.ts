import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ArtworksModule } from '../artworks/artworks.module';
import { AuthModule } from '../auth/auth.module';
import type { EnvironmentVariables } from '../config/env.validation';
import { MemberKeysService } from './member-keys.service';
import { OriginalsService } from './originals.service';
import { OwnershipController } from './ownership.controller';
import { RequestsService } from './requests.service';
import { TransfersController } from './transfers.controller';
import { TransfersService } from './transfers.service';
import { ViewersService } from './viewers.service';

/** Locking adds a few bytes to every megabyte. */
const LOCK_ROOM = 64 * 1024;

@Module({
  imports: [
    ArtworksModule,
    AuthModule,
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
        storage: memoryStorage(),
        limits: { fileSize: config.get('MAX_IMAGE_SIZE_MB', { infer: true }) * 1024 * 1024 + LOCK_ROOM, files: 1, fields: 10 },
      }),
    }),
  ],
  controllers: [OwnershipController, TransfersController],
  providers: [MemberKeysService, OriginalsService, RequestsService, TransfersService, ViewersService],
  exports: [TransfersService],
})
export class OwnershipModule {}
