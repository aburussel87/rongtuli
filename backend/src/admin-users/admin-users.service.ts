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

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return entities[char];
  });
}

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
    if (others === 0) throw new ForbiddenException('Tulio needs at least one active super admin');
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
    const site = this.config.get('PUBLIC_SITE_URL', { infer: true }).replace(/\/+$/, '');
    const heading =
      kind === 'welcome'
        ? `Welcome to the team, ${user.displayName}`
        : `Your password has been reset, ${user.displayName}`;
    const intro =
      kind === 'welcome'
        ? 'A Tulio team account has been created for you.'
        : 'A super admin reset your Tulio staff password.';
    const changePassword =
      "Your temporary password is below. Sign in with it, then choose your own password. You'll be asked to do this right away.";
    await this.mail.send({
      to: user.email,
      subject: kind === 'welcome' ? 'Your Tulio staff account' : 'Your new Tulio staff password',
      text:
        `${heading}\n\n${intro}\n\n` +
        `Username: ${user.username}\n\n${changePassword}\n\n` +
        `Temporary password: ${password}\n\nSign in to the admin panel: ${panel}/login\n\n` +
        `Never share your password. Nobody from Tulio will ask for it. If you didn't expect this email, contact your super admin.`,
      html: `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f2f3f5;color:#151c2b;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f2f3f5;padding:20px 12px 36px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:700px;">
          <tr><td style="padding:0 12px 24px;">
            <table role="presentation" cellspacing="0" cellpadding="0"><tr>
              <td><img src="${escapeHtml(site)}/icon-192.png" width="48" height="48" alt="Tulio" style="display:block;border-radius:12px;"></td>
              <td style="padding-left:12px;font-size:28px;font-weight:700;letter-spacing:-.5px;color:#5044e8;">Tulio</td>
            </tr></table>
          </td></tr>
          <tr><td style="padding:38px 40px 40px;background:#fff;border-radius:24px;">
            <h1 style="margin:0 0 24px;font-size:34px;line-height:1.2;letter-spacing:-.5px;color:#151c2b;">${escapeHtml(heading)}</h1>
            <p style="margin:0 0 26px;font-size:20px;line-height:1.55;">${escapeHtml(intro)}</p>
            <p style="margin:0 0 26px;font-size:20px;line-height:1.55;">Username: <strong>${escapeHtml(user.username)}</strong></p>
            <p style="margin:0 0 26px;font-size:20px;line-height:1.55;">${escapeHtml(changePassword)}</p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 28px;background:#f3f2ff;border-radius:16px;">
              <tr><td align="center" style="padding:22px 20px;font-family:Menlo,Consolas,monospace;font-size:34px;font-weight:700;line-height:1.35;letter-spacing:2px;overflow-wrap:anywhere;word-break:break-word;color:#151c2b;">${escapeHtml(password)}</td></tr>
            </table>
            <table role="presentation" cellspacing="0" cellpadding="0"><tr><td style="background:#5044e8;border-radius:12px;">
              <a href="${escapeHtml(panel)}/login" style="display:inline-block;padding:16px 28px;color:#fff;text-decoration:none;font-size:19px;font-weight:700;">Sign in to the admin panel</a>
            </td></tr></table>
          </td></tr>
          <tr><td style="padding:28px 12px 0;font-size:15px;line-height:1.6;color:#687183;">
            <p style="margin:0 0 12px;"><strong style="color:#151c2b;">Tulio</strong> · Staff account access</p>
            <p style="margin:0;">Never share your password. Nobody from Tulio will ask for it. If you didn't expect this email, contact your super admin.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`,
    });
    return { emailed: true };
  }
}
