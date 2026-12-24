import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { EnvironmentVariables } from '../config/env.validation';
import { ALLOWED_IMAGE_MIME } from './image.util';

/**
 * Multer settings for any module that accepts images: memory storage (files go straight to the
 * store), a size cap from env and a first-pass MIME filter. The real check is the magic-byte
 * sniff in the service, because the MIME type is whatever the client claims.
 */
export const ImageMulterModule = MulterModule.registerAsync({
  inject: [ConfigService],
  useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
    storage: memoryStorage(),
    limits: { fileSize: config.get('MAX_IMAGE_SIZE_MB', { infer: true }) * 1024 * 1024, files: 8, fields: 60 },
    fileFilter: (_req: unknown, file: Express.Multer.File, cb: (err: Error | null, accept: boolean) => void) => {
      if (!ALLOWED_IMAGE_MIME.includes(file.mimetype)) {
        cb(new BadRequestException('Only JPG, PNG or WebP images are accepted'), false);
        return;
      }
      cb(null, true);
    },
  }),
});

export const MAX_MESSAGE_FILES = 5;
const MAX_MESSAGE_FILE_MB = 15;

/** Photos and files in chat. Which types are allowed is decided from the content and name in MessageFilesService. */
export const MessageFilesMulterModule = MulterModule.register({
  storage: memoryStorage(),
  limits: { fileSize: MAX_MESSAGE_FILE_MB * 1024 * 1024, files: MAX_MESSAGE_FILES, fields: 5 },
});
