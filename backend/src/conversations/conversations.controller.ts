import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { ConversationsService } from './conversations.service';

class SendMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body!: string;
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

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post(':id/messages')
  send(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SendMessageDto) {
    return this.conversations.send(user, id, dto.body);
  }
}
