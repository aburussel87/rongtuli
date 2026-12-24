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
import { STAFF_ROLES, type AuthUser } from '../common/interfaces/auth-user.interface';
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
      where: { role: { in: STAFF_ROLES } },
      orderBy: [{ role: 'desc' }, { createdAt: 'asc' }],
      select: staffSelect,
    });
    return rows.map((r) => this.shape(r));
  }

  async create(dto: CreateStaffDto) {
    const taken = await this.prisma.user.findFirst({
      // Only among staff: a member may have the same email or username.
      where: { role: { in: STAFF_ROLES }, OR: [{ email: dto.email }, { username: dto.username }] },
      select: { email: true },
    });
    if (taken) {
      throw new ConflictException(
        taken.email === dto.email ? 'That email already has a staff account' : 'That username is taken',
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
      const taken = await this.prisma.user.findFirst({ where: { role: { in: STAFF_ROLES }, email: dto.email }, select: { id: true } });
      if (taken) throw new ConflictException('That email already has a staff account');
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
    if (role !== target.role || dto.isActive === false) await this.prisma.session.deleteMany({ where: { userId: id } });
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
    await this.prisma.session.deleteMany({ where: { userId: id } });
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
    user: { email: string; username: string; displayName: string; role: string },
    password: string,
    kind: 'welcome' | 'reset',
  ): Promise<{ emailed: boolean; tempPassword?: string }> {
    // Without a mail provider, don't print the password into the server logs: hand it back instead.
    if (this.config.get('MAIL_DRIVER', { infer: true }) === 'log') return { emailed: false, tempPassword: password };
    const panel = this.config.get('ADMIN_PANEL_URL', { infer: true }).replace(/\/+$/, '');
    const site = this.config.get('PUBLIC_SITE_URL', { infer: true }).replace(/\/+$/, '');
    const roleName = user.role === 'SUPER_ADMIN' ? 'super admin' : 'staff member';
    const heading =
      kind === 'welcome'
        ? `Welcome to the team, ${user.displayName}`
        : `Your password has been reset, ${user.displayName}`;
    const intro =
      kind === 'welcome'
        ? `A Tulio team account has been created for you as a ${roleName}.`
        : `A super admin reset your Tulio ${roleName} password.`;
    const changePassword =
      "Your temporary password is below. Sign in with it, then choose your own password: you'll be asked to do that right away.";
    await this.mail.send({
      to: user.email,
      subject: kind === 'welcome' ? 'Your Tulio staff account' : 'Your new Tulio staff password',
      text:
        `${heading}\n\n${intro}\n\n` +
        `Username: ${user.username}\n\n${changePassword}\n\nTemporary password: ${password}\n\n` +
        `Sign in to the admin panel: ${panel}/login\n\n` +
        `Questions? Reply to this email or contact your super admin. Never share your password; nobody from Tulio will ask for it.`,
      html: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(kind === 'welcome' ? 'Your Tulio team account' : 'Your Tulio staff password')}</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;color:#111827;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${escapeHtml(intro)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 16px"><a href="${escapeHtml(site)}" style="text-decoration:none;color:#4f46e5;font-size:20px;font-weight:700"><img src="${escapeHtml(site)}/icon-192.png" width="42" height="42" alt="Tulio" style="display:inline-block;vertical-align:middle;border:0;width:42px;height:42px;border-radius:10px"><span style="vertical-align:middle;padding-left:9px">Tulio</span></a></td></tr>
<tr><td style="background:#fff;border-radius:14px;padding:28px 26px">
<h1 style="margin:0 0 16px;font-size:21px;line-height:1.3;color:#111827">${escapeHtml(heading)}</h1>
<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#111827">${escapeHtml(intro)}</p>
<p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#111827">${escapeHtml(changePassword)}</p>
<p style="margin:0 0 6px;font-size:12px;font-weight:600;letter-spacing:.6px;text-transform:uppercase;color:#6b7280">Username</p>
<div style="margin:0 0 16px;padding:14px 16px;background:#f5f5ff;border:1px solid #e0e0fb;border-radius:10px;text-align:center;font-size:20px;font-weight:700;letter-spacing:0.5px;color:#111827;font-family:Menlo,Consolas,monospace;overflow-wrap:anywhere;word-break:break-word;cursor:text;-webkit-user-select:all;-moz-user-select:all;user-select:all"><span style="-webkit-user-select:all;-moz-user-select:all;user-select:all">${escapeHtml(user.username)}</span></div>
<p style="margin:0 0 6px;font-size:12px;font-weight:600;letter-spacing:.6px;text-transform:uppercase;color:#6b7280">Temporary password</p>
<div style="margin:0 0 16px;padding:14px 16px;background:#f5f5ff;border:1px solid #e0e0fb;border-radius:10px;text-align:center;font-size:24px;font-weight:700;letter-spacing:2px;color:#111827;font-family:Menlo,Consolas,monospace;overflow-wrap:anywhere;word-break:break-word;cursor:text;-webkit-user-select:all;-moz-user-select:all;user-select:all"><span style="-webkit-user-select:all;-moz-user-select:all;user-select:all">${escapeHtml(password)}</span></div>
<p style="margin:-6px 0 18px;font-size:13px;line-height:1.5;color:#6b7280;text-align:center">Tap or click the username or password once to select all of it, then copy.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 4px"><tr><td style="border-radius:8px;background:#4f46e5"><a href="${escapeHtml(panel)}/login" style="display:inline-block;padding:12px 22px;font-size:15px;font-weight:600;color:#fff;text-decoration:none;border-radius:8px">Sign in to the admin panel</a></td></tr></table>
</td></tr>
<tr><td style="padding:20px 8px 0;font-size:13px;line-height:1.6;color:#6b7280">
<p style="margin:0 0 10px">Questions? Reply to this email or contact your super admin.</p>
<p style="margin:0 0 10px"><a href="${escapeHtml(site)}" style="color:#4f46e5;text-decoration:none">Tulio</a> · Staff account access</p>
<p style="margin:0">Never share your password: nobody from Tulio will ask for it. If you didn't expect this email, let your super admin know.</p>
</td></tr></table></td></tr></table>
</body></html>`,
    });
    return { emailed: true };
  }
}
