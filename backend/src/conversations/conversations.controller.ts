import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query, Res, StreamableFile, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { MAX_MESSAGE_FILES } from '../storage/upload.options';
import { LIBRARY_KINDS, type LibraryKind } from './chat-library.service';
import { ConversationsService } from './conversations.service';
import { REACTIONS } from './message-view';

class SendMessageDto {
  /** May be left out when files are sent. */
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  body?: string;

  @IsOptional()
  @IsUUID()
  replyToId?: string;

  /** The browser's id for this message: a retry with the same one gives back the message already stored. */
  @IsOptional()
  @IsUUID()
  clientId?: string;
}

class EditMessageDto {
  @IsString()
  @MaxLength(4000)
  body!: string;
}

class LibraryQueryDto {
  @IsIn(LIBRARY_KINDS)
  kind!: LibraryKind;

  @IsOptional()
  @IsUUID()
  cursor?: string;
}

class ReactDto {
  @IsIn(REACTIONS)
  emoji!: string;
}

class PeopleQueryDto {
  /** Empty: suggestions (recent chats, then people you follow). */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  q?: string;
}

class MessagesQueryDto {
  /** Load messages older than this timestamp. */
  @IsOptional()
  @IsISO8601()
  before?: string;

  /** "false" while the tab is in the background, so the other person doesn't see "Seen" too early. */
  @IsOptional()
  @IsIn(['true', 'false'])
  markRead?: 'true' | 'false';
}

@ApiTags('messages')
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.conversations.list(user);
  }

  /** Find someone to message. Declared before ':id' so "people" isn't read as a conversation ID. */
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('people')
  people(@CurrentUser() user: AuthUser, @Query() q: PeopleQueryDto) {
    return this.conversations.searchPeople(user, q.q);
  }

  @Post('with/:username')
  start(@CurrentUser() user: AuthUser, @Param('username') username: string) {
    return this.conversations.startDirect(user, username);
  }

  @Get(':id')
  messages(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Query() q: MessagesQueryDto) {
    return this.conversations.messages(user, id, q.before, q.markRead !== 'false');
  }

  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @Post(':id/read')
  @HttpCode(200)
  read(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.conversations.markRead(user, id);
  }

  /** Photos, files or links sent in the chat. */
  @Get(':id/library')
  library(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Query() q: LibraryQueryDto) {
    return this.conversations.library(user, id, q.kind, q.cursor);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiConsumes('application/json', 'multipart/form-data')
  @UseInterceptors(FilesInterceptor('files', MAX_MESSAGE_FILES))
  @Post(':id/messages')
  send(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    return this.conversations.send(user, id, dto, files);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Patch(':id/messages/:messageId')
  edit(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Body() dto: EditMessageDto,
  ) {
    return this.conversations.edit(user, id, messageId, dto.body);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Put(':id/messages/:messageId/reaction')
  react(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Body() dto: ReactDto,
  ) {
    return this.conversations.react(user, id, messageId, dto.emoji);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Delete(':id/messages/:messageId/reaction')
  unreact(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('messageId', ParseUUIDPipe) messageId: string) {
    return this.conversations.react(user, id, messageId, null);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Delete(':id/messages/:messageId')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('messageId', ParseUUIDPipe) messageId: string) {
    return this.conversations.remove(user, id, messageId);
  }

  /** Photos open in the chat; everything else is only ever downloaded, never run by the browser. */
  @Throttle({ default: { limit: 600, ttl: 60_000 } })
  @Get(':id/attachments/:attachmentId')
  async attachment(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const file = await this.conversations.attachment(user, id, attachmentId);
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `${file.isImage ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // A file never changes; the browser may keep it for a while, shared caches may not.
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return new StreamableFile(file.buffer);
  }
}
