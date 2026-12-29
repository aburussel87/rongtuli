import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ModerationActionType } from '@prisma/client';
import { dayText } from '../common/utils/day';
import type { EnvironmentVariables } from '../config/env.validation';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../database/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { can, type AuthUser } from '../common/interfaces/auth-user.interface';
import { banEmail } from './ban-email';

/** Where people write to us, unless MAIL_REPLY_TO says otherwise. The same address as on the website. */
const SUPPORT_EMAIL = 'support@tulio.bd';

/**
 * Account-level enforcement (warning → removal → suspension → ban), shared by report handling and
 * the admin Users page. Every step is recorded so the member and appeal reviewers can see it.
 */
@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly mail: MailService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async act(actor: AuthUser, userId: string, type: ModerationActionType, reason: string, days?: number) {
    const target = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!target) throw new NotFoundException('User not found');
    // Staff accounts are managed on the Staff page, not moderated.
    if (target.role !== 'USER') throw new ForbiddenException('Staff accounts are managed on the Staff page');
    if (!can(actor, 'members')) throw new ForbiddenException('You need the "members" permission to take action on accounts');
    // Banning, and re-opening a banned (closed) account, need the ban permission; lifting a suspension doesn't.
    if ((type === 'BAN' || (type === 'RESTORE' && !target.isActive)) && !can(actor, 'members.ban')) {
      throw new ForbiddenException('You need the "ban members" permission for this');
    }

    const until = type === 'SUSPENSION' ? new Date(Date.now() + (days ?? 7) * 86_400_000) : null;
    await this.prisma.$transaction(async (tx) => {
      await tx.moderationAction.create({ data: { userId, actorId: actor.id, type, reason, until } });
      if (type === 'SUSPENSION') {
        await tx.user.update({ where: { id: userId }, data: { suspendedUntil: until } });
      } else if (type === 'BAN') {
        await tx.user.update({ where: { id: userId }, data: { isActive: false, commissionsOpen: false } });
        await tx.artwork.updateMany({ where: { artistId: userId, status: { in: ['PUBLISHED', 'PENDING'] } }, data: { status: 'REMOVED' } });
      } else if (type === 'RESTORE') {
        await tx.user.update({ where: { id: userId }, data: { isActive: true, suspendedUntil: null } });
      }
    });

    if (type === 'WARNING') {
      await this.realtime.notify(userId, { text: `Warning from Tulio moderators: ${reason}`, link: '/settings', push: 'always' }, actor.id);
    } else if (until) {
      const text = `Your account is suspended until ${dayText(until)}`;
      // They can't open Tulio until then; signing in tells them the reason.
      await this.realtime.notify(userId, { text: `${text}: ${reason}`, push: 'always', alert: { text: `${text}. Tap to see why.`, link: '/login' } }, actor.id);
    } else if (type === 'BAN') {
      // By email only. It is sent in the background: a slow mail provider must not hold up the ban.
      const site = this.config.get('PUBLIC_SITE_URL', { infer: true }).replace(/\/+$/, '');
      void this.mail.send(banEmail(target.email, target.displayName, reason, this.config.get('MAIL_REPLY_TO', { infer: true }) ?? SUPPORT_EMAIL, site));
    }
    if (type === 'SUSPENSION' || type === 'BAN') await this.realtime.disconnectUser(userId);
    return { id: userId, username: target.username, action: type };
  }

  history(userId: string) {
    return this.prisma.moderationAction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { actor: { select: { username: true, displayName: true } } },
    });
  }
}
