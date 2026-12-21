import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Headers } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { PushService } from './push.service';

class DeviceDto {
  @IsString()
  @MinLength(20)
  @MaxLength(4096)
  token!: string;
}

class PushSettingsDto {
  @IsOptional()
  @IsBoolean()
  messages?: boolean;

  @IsOptional()
  @IsBoolean()
  orders?: boolean;

  @IsOptional()
  @IsBoolean()
  social?: boolean;
}

@ApiTags('push')
@Controller('push')
export class PushController {
  constructor(private readonly push: PushService) {}

  /** This browser's Firebase token, so it gets push notifications for the signed-in member. */
  @Post('devices')
  @HttpCode(200)
  register(@CurrentUser() user: AuthUser, @Body() dto: DeviceDto, @Headers('user-agent') ua?: string) {
    return this.push.register(user.id, dto.token, ua);
  }

  /** Stop pushing to this browser (turned off, or signing out). */
  @Delete('devices')
  unregister(@CurrentUser() user: AuthUser, @Body() dto: DeviceDto) {
    return this.push.unregister(user.id, dto.token);
  }

  @Get('settings')
  settings(@CurrentUser() user: AuthUser) {
    return this.push.settings(user.id);
  }

  @Patch('settings')
  update(@CurrentUser() user: AuthUser, @Body() dto: PushSettingsDto) {
    return this.push.updateSettings(user.id, dto);
  }
}
