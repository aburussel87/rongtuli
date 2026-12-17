import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Audit } from '../audit/audit.decorator';
import { Public } from '../common/decorators/public.decorator';
import { RequirePermission, Staff } from '../common/decorators/roles.decorator';
import { UpdateSettingsDto } from './dto/settings.dto';
import { SettingsService } from './settings.service';

@ApiTags('settings')
@Controller()
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Public()
  @Get('settings')
  get() {
    return this.settings.publicSettings();
  }

  @Staff()
  @RequirePermission('settings')
  @Get('admin/settings')
  getAdmin() {
    return this.settings.get();
  }

  @Staff()
  @RequirePermission('settings')
  @Audit('Settings')
  @Put('admin/settings')
  update(@Body() dto: UpdateSettingsDto) {
    return this.settings.update(dto);
  }
}
