import { Global, Module } from '@nestjs/common';
import { MessageFilesMulterModule } from '../storage/upload.options';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { MessageFilesService } from './message-files.service';

@Global()
@Module({
  imports: [MessageFilesMulterModule],
  controllers: [ConversationsController],
  providers: [ConversationsService, MessageFilesService],
  exports: [ConversationsService, MessageFilesService],
})
export class ConversationsModule {}
