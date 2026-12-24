import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import type { Response } from 'express';
import { setAuthCookie } from '../auth/auth-cookie';
import { AuthService } from '../auth/auth.service';
import { SessionsService } from '../auth/sessions.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { isStaff, type AuthUser } from '../common/interfaces/auth-user.interface';
import type { EnvironmentVariables } from '../config/env.validation';
import { RealtimeService } from '../realtime/realtime.service';

class TrustDeviceDto {
  @IsBoolean()
  trusted!: boolean;
}

/** The devices an account is signed in on. The same endpoints serve members and staff. */
@ApiTags('auth')
@Controller('auth/sessions')
export class SessionsController {
  constructor(
    private readonly sessions: SessionsService,
    private readonly auth: AuthService,
    private readonly realtime: RealtimeService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.sessions.list(user);
  }

  /** "Trust this device", for the browser asking. Sends a new cookie with the new lifetime. */
  @Patch('current')
  async trust(@CurrentUser() user: AuthUser, @Body() dto: TrustDeviceDto, @Res({ passthrough: true }) res: Response) {
    setAuthCookie(res, this.config, await this.auth.trustDevice(user, dto.trusted), isStaff(user.role));
    return this.sessions.list(user);
  }

  /** Signs out every other device. */
  @Post('sign-out-others')
  @HttpCode(200)
  async signOutOthers(@CurrentUser() user: AuthUser) {
    const ids = await this.sessions.revokeOthers(user);
    this.realtime.disconnectSessions(ids);
    return this.sessions.list(user);
  }

  @Delete(':id')
  async signOut(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    if (id === user.sessionId) throw new BadRequestException('Use Log out to sign out of this device');
    await this.sessions.revoke(user, id);
    this.realtime.disconnectSessions([id]);
    return this.sessions.list(user);
  }
}
