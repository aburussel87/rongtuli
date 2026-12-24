import { Global, Module } from '@nestjs/common';
import { MessageFilesMulterModule } from '../storage/upload.options';
import { ChatLibraryService } from './chat-library.service';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { MessageFilesService } from './message-files.service';

@Global()
@Module({
  imports: [MessageFilesMulterModule],
  controllers: [ConversationsController],
  providers: [ConversationsService, MessageFilesService, ChatLibraryService],
  exports: [ConversationsService, MessageFilesService],
})
export class ConversationsModule {}
