import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { ReportTarget } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { can, type AuthUser } from '../common/interfaces/auth-user.interface';
import { paginate, skipTake } from '../common/utils/pagination';
import { plainText } from '../common/utils/sanitize';
import { truncate } from '../common/utils/string';
import { MessageFilesService } from '../conversations/message-files.service';
import { previewSelect, previewText } from '../conversations/message-view';
import { JobModerationService } from '../job-board/job-moderation.service';
import { ModerationService } from './moderation.service';
import type { CreateReportDto, ReportsQueryDto, ResolveReportDto } from './reports.dto';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly moderation: ModerationService,
    private readonly messageFiles: MessageFilesService,
    private readonly jobs: JobModerationService,
  ) {}

  /** Who owns the reported thing, and a label moderators can read even after it's removed. */
  private async target(type: ReportTarget, id: string): Promise<{ ownerId: string | null; label: string; link?: string }> {
    switch (type) {
      case 'ARTWORK': {
        const a = await this.prisma.artwork.findUnique({ where: { id }, select: { artistId: true, title: true, slug: true } });
        if (!a) throw new NotFoundException('Artwork not found');
        return { ownerId: a.artistId, label: `Artwork: ${a.title}`, link: `/art/${a.slug}` };
      }
      case 'COMMENT': {
        const c = await this.prisma.comment.findUnique({ where: { id }, select: { authorId: true, body: true } });
        if (!c) throw new NotFoundException('Comment not found');
        return { ownerId: c.authorId, label: `Comment: ${truncate(c.body, 150)}` };
      }
      case 'USER': {
        const u = await this.prisma.user.findUnique({ where: { id }, select: { id: true, username: true } });
        if (!u) throw new NotFoundException('User not found');
        return { ownerId: u.id, label: `User: @${u.username}`, link: `/@${u.username}` };
      }
      case 'MESSAGE': {
        const m = await this.prisma.message.findUnique({ where: { id }, select: { senderId: true, ...previewSelect } });
        if (!m) throw new NotFoundException('Message not found');
        return { ownerId: m.senderId, label: `Message: ${truncate(previewText({ ...m, deletedAt: null }), 150)}` };
      }
      case 'JOB': {
        const j = await this.prisma.jobPost.findUnique({ where: { id }, select: { posterId: true, title: true } });
        if (!j) throw new NotFoundException('Job not found');
        return { ownerId: j.posterId, label: `Job: ${j.title}`, link: `/jobs/${id}` };
      }
    }
  }

  async create(user: AuthUser, dto: CreateReportDto) {
    const t = await this.target(dto.targetType, dto.targetId);
    if (t.ownerId === user.id) throw new BadRequestException("You can't report your own content");
    if (dto.targetType === 'MESSAGE') {
      // Only someone in the conversation may report a message (they're the only ones who can see it).
      const m = await this.prisma.message.findUnique({ where: { id: dto.targetId }, select: { conversationId: true } });
      const member = await this.prisma.conversationParticipant.findUnique({
        where: { conversationId_userId: { conversationId: m!.conversationId, userId: user.id } },
      });
      if (!member) throw new NotFoundException('Message not found');
    }
    const dup = await this.prisma.report.findFirst({
      where: { reporterId: user.id, targetType: dto.targetType, targetId: dto.targetId, status: 'OPEN' },
    });
    if (dup) throw new ConflictException('You already reported this. Our team will review it within 48 hours.');
    const report = await this.prisma.report.create({
      data: {
        reporterId: user.id,
        targetType: dto.targetType,
        targetId: dto.targetId,
        targetLabel: t.label.slice(0, 200),
        reason: dto.reason,
        details: dto.details ? plainText(dto.details) : null,
      },
    });
    this.realtime.staffChanged('reports');
    this.realtime.staffNotice({ text: `New report: ${t.label}`, link: `/reports/${report.id}`, topic: 'reports' });
    return { id: report.id, status: report.status };
  }

  async list(q: ReportsQueryDto) {
    const where = { ...(q.status ? { status: q.status } : {}), ...(q.targetType ? { targetType: q.targetType } : {}) };
    const [rows, total] = await Promise.all([
      this.prisma.report.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake(q.page, q.limit),
        include: {
          reporter: { select: { username: true, displayName: true } },
          resolvedBy: { select: { username: true } },
        },
      }),
      this.prisma.report.count({ where }),
    ]);
    return paginate(rows, total, q.page, q.limit);
  }

  async get(id: string) {
    const report = await this.prisma.report.findUnique({
      where: { id },
      include: {
        reporter: { select: { id: true, username: true, displayName: true } },
        resolvedBy: { select: { username: true } },
      },
    });
    if (!report) throw new NotFoundException('Report not found');
    let target: Awaited<ReturnType<ReportsService['target']>> | null = null;
    try {
      target = await this.target(report.targetType, report.targetId);
    } catch {
      target = null; // already deleted
    }
    const owner = target?.ownerId
      ? await this.prisma.user.findUnique({
          where: { id: target.ownerId },
          select: { id: true, username: true, displayName: true, isActive: true, suspendedUntil: true },
        })
      : null;
    const [history, otherReports] = await Promise.all([
      owner ? this.moderation.history(owner.id) : [],
      this.prisma.report.count({ where: { targetId: report.targetId, id: { not: id } } }),
    ]);
    return { ...report, target, owner, ownerHistory: history, otherReports };
  }

  async resolve(actor: AuthUser, id: string, dto: ResolveReportDto) {
    const report = await this.prisma.report.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('Report not found');
    if (report.status !== 'OPEN') throw new ConflictException('This report was already handled');
    // Check account-level permissions up front, so nothing is half-done if they're missing.
    if ((dto.action === 'warn' || dto.action === 'suspend') && !can(actor, 'members')) {
      throw new ForbiddenException('You need the "members" permission to warn or suspend');
    }
    if (dto.action === 'ban' && !can(actor, 'members.ban')) {
      throw new ForbiddenException('You need the "ban members" permission to ban');
    }

    if (dto.action !== 'dismiss') {
      let ownerId: string | null = null;
      try {
        ownerId = (await this.target(report.targetType, report.targetId)).ownerId;
      } catch {
        ownerId = null;
      }
      // Content removal applies to every action except dismiss; account steps escalate on top.
      await this.removeContent(report.targetType, report.targetId, dto.note);
      if (ownerId) {
        if (dto.action === 'remove') {
          await this.prisma.moderationAction.create({
            data: { userId: ownerId, actorId: actor.id, type: 'CONTENT_REMOVAL', reason: dto.note },
          });
          await this.realtime.notify(ownerId, { text: `Your content was removed by moderators: ${dto.note}`, push: 'always' }, actor.id);
        } else {
          const type = dto.action === 'warn' ? 'WARNING' : dto.action === 'suspend' ? 'SUSPENSION' : 'BAN';
          await this.moderation.act(actor, ownerId, type, dto.note, dto.days);
        }
      }
    }

    const updated = await this.prisma.report.update({
      where: { id },
      data: {
        status: dto.action === 'dismiss' ? 'DISMISSED' : 'RESOLVED',
        resolution: `${dto.action}: ${dto.note}`,
        resolvedById: actor.id,
        resolvedAt: new Date(),
      },
    });
    // Close duplicate reports about the same thing in one go.
    await this.prisma.report.updateMany({
      where: { targetId: report.targetId, status: 'OPEN' },
      data: { status: updated.status, resolution: `Handled with report ${id.slice(0, 8)}`, resolvedById: actor.id, resolvedAt: new Date() },
    });
    if (report.targetType === 'MESSAGE') {
      // Its sender deleted it while we were looking at it: nobody needs the content any more.
      const deleted = await this.prisma.message.count({ where: { id: report.targetId, deletedAt: { not: null } } });
      if (deleted) await this.messageFiles.erase(report.targetId);
    }
    if (report.reporterId) {
      await this.realtime.notify(report.reporterId, {
        text:
          dto.action === 'dismiss'
            ? 'We reviewed your report and found no breach of the guidelines.'
            : 'Thanks for your report. We took action.',
      }, actor.id);
    }
    return updated;
  }

  private async removeContent(type: ReportTarget, id: string, note: string) {
    if (type === 'JOB') await this.jobs.takeDown(id, note);
    if (type === 'ARTWORK') await this.prisma.artwork.updateMany({ where: { id }, data: { status: 'REMOVED' } });
    if (type === 'COMMENT') {
      const hidden = await this.prisma.comment.updateManyAndReturn({ where: { id }, data: { isHidden: true }, select: { artworkId: true } });
      for (const c of hidden) this.realtime.commentRemoved(c.artworkId, id);
    }
    if (type === 'MESSAGE') {
      const files = await this.prisma.messageAttachment.findMany({ where: { messageId: id }, select: { path: true } });
      await this.prisma.$transaction([
        this.prisma.message.updateMany({ where: { id }, data: { body: '[removed by moderators]' } }),
        this.prisma.messageAttachment.deleteMany({ where: { messageId: id } }),
      ]);
      await this.messageFiles.discard(files);
    }
  }
}
