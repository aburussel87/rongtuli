import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Audit } from '../audit/audit.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { SuperAdmin } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { AdminUsersService } from './admin-users.service';
import { CreateStaffDto, UpdateStaffDto } from './dto/admin-user.dto';

/** Staff management: super admins only. */
@ApiTags('admin')
@SuperAdmin()
@Controller('admin-users')
export class AdminUsersController {
  constructor(private readonly adminUsers: AdminUsersService) {}

  @Get()
  list() {
    return this.adminUsers.list();
  }

  @Get('permissions')
  permissions() {
    return this.adminUsers.catalogue();
  }

  @Audit('AdminUser')
  @Post()
  create(@Body() dto: CreateStaffDto) {
    return this.adminUsers.create(dto);
  }

  @Audit('AdminUser')
  @Patch(':id')
  update(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateStaffDto) {
    return this.adminUsers.update(actor, id, dto);
  }

  @Audit('AdminUser', 'RESET_PASSWORD')
  @Post(':id/reset-password')
  @HttpCode(200)
  resetPassword(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.adminUsers.resetPassword(actor, id);
  }

  @Audit('AdminUser')
  @Delete(':id')
  remove(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.adminUsers.remove(actor, id);
  }
}
