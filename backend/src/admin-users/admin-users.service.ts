import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import type { EnvironmentVariables } from '../config/env.validation';
import { PrismaService } from '../database/prisma.service';
import { MailService } from '../mail/mail.service';
import { RealtimeService } from '../realtime/realtime.service';
import { BCRYPT_COST, temporaryPassword } from '../auth/password.util';
import { ALL_PERMISSIONS, DEFAULT_STAFF_PERMISSIONS, PERMISSIONS, normalizePermissions } from '../common/permissions';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import type { CreateStaffDto, UpdateStaffDto } from './dto/admin-user.dto';

const staffSelect = {
  id: true,
  email: true,
  username: true,
  displayName: true,
  phone: true,
  role: true,
  permissions: true,
  isActive: true,
  mustChangePassword: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

type StaffRow = Prisma.UserGetPayload<{ select: typeof staffSelect }>;

/** Super admins add and manage staff accounts and other super admins. */
@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly mail: MailService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  /** The permission catalogue for the Staff page. */
  catalogue() {
    return {
      permissions: ALL_PERMISSIONS.map((key) => ({ key, label: PERMISSIONS[key] })),
      defaults: DEFAULT_STAFF_PERMISSIONS,
    };
  }

  async list() {
    const rows = await this.prisma.user.findMany({
      where: { role: { in: ['STAFF', 'SUPER_ADMIN'] } },
      orderBy: [{ role: 'desc' }, { createdAt: 'asc' }],
      select: staffSelect,
    });
    return rows.map((r) => this.shape(r));
  }

  async create(dto: CreateStaffDto) {
    const taken = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { username: dto.username }] },
      select: { email: true },
    });
    if (taken) {
      throw new ConflictException(
        taken.email === dto.email ? 'That email already has an account. Use a different email for staff.' : 'That username is taken',
      );
    }

    const password = temporaryPassword();
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        username: dto.username,
        displayName: dto.displayName,
        phone: dto.phone,
        role: dto.role,
        permissions: dto.role === 'STAFF' ? normalizePermissions(dto.permissions ?? DEFAULT_STAFF_PERMISSIONS) : [],
        passwordHash: await bcrypt.hash(password, BCRYPT_COST),
        mustChangePassword: true,
        adultConfirmedAt: new Date(),
      },
      select: staffSelect,
    });
    return { ...this.shape(user), ...(await this.sendCredentials(user, password, 'welcome')) };
  }

  async update(actor: AuthUser, id: string, dto: UpdateStaffDto) {
    const target = await this.staffOrThrow(id);
    if (id === actor.id && (dto.role === 'STAFF' || dto.isActive === false)) {
      throw new ForbiddenException("You can't demote or deactivate yourself");
    }
    const losesSuper = target.role === 'SUPER_ADMIN' && (dto.role === 'STAFF' || dto.isActive === false);
    if (losesSuper) await this.assertAnotherSuperAdmin(id);
    if (dto.email && dto.email !== target.email) {
      const taken = await this.prisma.user.findUnique({ where: { email: dto.email }, select: { id: true } });
      if (taken) throw new ConflictException('That email already has an account');
    }

    const role = dto.role ?? target.role;
    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        displayName: dto.displayName,
        email: dto.email,
        phone: dto.phone,
        role: dto.role,
        isActive: dto.isActive,
        permissions:
          role === 'SUPER_ADMIN'
            ? []
            : dto.permissions !== undefined
              ? normalizePermissions(dto.permissions)
              : dto.role === 'STAFF' && target.role === 'SUPER_ADMIN'
                ? DEFAULT_STAFF_PERMISSIONS
                : undefined,
      },
      select: staffSelect,
    });

    // Role, access or permission changes take effect at once: drop their live connections so
    // the panel reloads with the new access.
    if (dto.role !== undefined || dto.isActive === false || dto.permissions !== undefined) {
      await this.realtime.disconnectUser(id);
    }
    return this.shape(updated);
  }

  /** New temporary password, emailed; signs the person out everywhere. */
  async resetPassword(actor: AuthUser, id: string) {
    const target = await this.staffOrThrow(id);
    if (id === actor.id) throw new ForbiddenException('Change your own password from your account menu');
    const password = temporaryPassword();
    const updated = await this.prisma.user.update({
      where: { id },
      data: { passwordHash: await bcrypt.hash(password, BCRYPT_COST), mustChangePassword: true },
      select: staffSelect,
    });
    await this.realtime.disconnectUser(id);
    return { ...this.shape(updated), ...(await this.sendCredentials(target, password, 'reset')) };
  }

  async remove(actor: AuthUser, id: string) {
    if (id === actor.id) throw new ForbiddenException("You can't delete yourself");
    const target = await this.prisma.user.findUnique({
      where: { id },
      include: { _count: { select: { artworks: true, payouts: true, activityLogs: true, reportsResolved: true, disputesDecided: true } } },
    });
    if (!target || target.role === 'USER') throw new NotFoundException('Staff account not found');
    if (target.role === 'SUPER_ADMIN') await this.assertAnotherSuperAdmin(id);
    if (Object.values(target._count).some((n) => n > 0)) {
      throw new ConflictException('This account has a history in the audit log. Deactivate it instead.');
    }
    await this.realtime.disconnectUser(id);
    await this.prisma.user.delete({ where: { id } });
    return { id, username: target.username, deleted: true };
  }

  // ───────────── helpers ─────────────

  private shape(row: StaffRow) {
    return {
      ...row,
      permissions: row.role === 'SUPER_ADMIN' ? ALL_PERMISSIONS : normalizePermissions(row.permissions),
    };
  }

  private async staffOrThrow(id: string) {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target || target.role === 'USER') throw new NotFoundException('Staff account not found');
    return target;
  }

  /** There must always be at least one active super admin. */
  private async assertAnotherSuperAdmin(exceptId: string) {
    const others = await this.prisma.user.count({ where: { role: 'SUPER_ADMIN', isActive: true, id: { not: exceptId } } });
    if (others === 0) throw new ForbiddenException('Rongtuli needs at least one active super admin');
  }

  /**
   * Emails the username and temporary password. While email sending isn't set up (MAIL_DRIVER=log)
   * the password is returned once, so the super admin can pass it on another way.
   */
  private async sendCredentials(
    user: { email: string; username: string; displayName: string },
    password: string,
    kind: 'welcome' | 'reset',
  ): Promise<{ emailed: boolean; tempPassword?: string }> {
    // Without a mail provider, don't print the password into the server logs: hand it back instead.
    if (this.config.get('MAIL_DRIVER', { infer: true }) === 'log') return { emailed: false, tempPassword: password };
    const panel = this.config.get('ADMIN_PANEL_URL', { infer: true }).replace(/\/+$/, '');
    const intro =
      kind === 'welcome'
        ? `You've been added to the Rongtuli team. Here are your admin panel sign-in details:`
        : `A super admin reset your Rongtuli admin panel password. Your new sign-in details:`;
    await this.mail.send({
      to: user.email,
      subject: kind === 'welcome' ? 'Your Rongtuli staff account' : 'Your new Rongtuli staff password',
      text:
        `Hi ${user.displayName},\n\n${intro}\n\n` +
        `  Sign in at: ${panel}/login\n  Username:   ${user.username}\n  Temporary password: ${password}\n\n` +
        `You'll be asked to choose your own password when you sign in. Don't share these details with anyone.`,
    });
    return { emailed: true };
  }
}
