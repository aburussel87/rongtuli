import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { paginate, skipTake } from '../common/utils/pagination';
import { CreditsService } from '../credits/credits.service';
import { PrismaService } from '../database/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import type { AdminJobsQueryDto } from './job-board.dto';
import { jobInclude, toJob } from './job-view';

/** Staff side of the jobs board. */
@Injectable()
export class JobModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
    private readonly realtime: RealtimeService,
  ) {}

  async list(q: AdminJobsQueryDto) {
    const where: Prisma.JobPostWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.q ? { OR: [{ title: { contains: q.q, mode: 'insensitive' } }, { poster: { username: { contains: q.q.replace(/^@/, ''), mode: 'insensitive' } } }] } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.jobPost.findMany({ where, include: jobInclude, orderBy: { createdAt: 'desc' }, ...skipTake(q.page, q.limit) }),
      this.prisma.jobPost.count({ where }),
    ]);
    return paginate(rows.map((j) => ({ ...toJob(j), removedNote: j.removedNote })), total, q.page, q.limit);
  }

  async remove(id: string, note: string) {
    if (!(await this.takeDown(id, note))) throw new ConflictException('This job was already removed');
    const job = await this.prisma.jobPost.findUniqueOrThrow({ where: { id }, select: { title: true } });
    return { id, title: job.title };
  }

  /** Takes a job down for breaking the rules. Artists get back the credits they used on it. */
  async takeDown(id: string, note: string): Promise<boolean> {
    const job = await this.prisma.jobPost.findUnique({ where: { id }, include: { applications: true } });
    if (!job) throw new NotFoundException('Job not found');
    const back = job.applications.filter((a) => a.status !== 'CHOSEN' && a.creditsUsed > 0);
    const done = await this.prisma.$transaction(async (tx) => {
      // Conditional, so credits are only ever returned once.
      const res = await tx.jobPost.updateMany({ where: { id, status: { not: 'REMOVED' } }, data: { status: 'REMOVED', removedNote: note } });
      if (res.count !== 1) return false;
      for (const a of back) await this.credits.giveBack(tx, a.artistId, a.creditsUsed, id, 'Job removed by Tulio');
      return true;
    });
    if (!done) return false;
    await this.realtime.notify(job.posterId, { text: `Your job “${job.title}” was removed by moderators: ${note}`, link: `/jobs/${id}`, topic: 'jobs', push: 'always' });
    for (const a of job.applications.filter((x) => x.status === 'SENT')) {
      const credits = a.creditsUsed ? ` Your ${a.creditsUsed === 1 ? 'credit is' : 'credits are'} back.` : '';
      await this.realtime.notify(a.artistId, { text: `The job “${job.title}” was removed by Tulio.${credits}`, link: '/jobs', topic: 'jobs' });
    }
    return true;
  }
}
