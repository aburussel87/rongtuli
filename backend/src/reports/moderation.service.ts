import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { ModerationActionType } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { can, type AuthUser } from '../common/interfaces/auth-user.interface';

/**
 * Account-level enforcement (warning → removal → suspension → ban), shared by report handling and
 * the admin Users page. Every step is recorded so the member and appeal reviewers can see it.
 */
@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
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
        await tx.artwork.updateMany({ where: { artistId: userId, status: 'PUBLISHED' }, data: { status: 'REMOVED' } });
      } else if (type === 'RESTORE') {
        await tx.user.update({ where: { id: userId }, data: { isActive: true, suspendedUntil: null } });
      }
    });

    if (type === 'SUSPENSION' || type === 'BAN') await this.realtime.disconnectUser(userId);
    if (type === 'WARNING') {
      await this.realtime.notify(userId, { text: `Warning from Rongtuli moderators: ${reason}`, link: '/settings' }, actor.id);
    }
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
