import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { JobPost, JobStatus, Prisma } from '@prisma/client';
import { CommissionsService } from '../commissions/commissions.service';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { formatMoney } from '../common/utils/money';
import { paginate, skipTake } from '../common/utils/pagination';
import { startOfToday } from '../common/utils/day';
import { plainText } from '../common/utils/sanitize';
import { timeFrame } from '../commissions/rules';
import { CreditsService } from '../credits/credits.service';
import { ExperienceService } from '../experience/experience.service';
import { PrismaService } from '../database/prisma.service';
import { PricingService } from '../pricing/pricing.service';
import { RealtimeService } from '../realtime/realtime.service';
import type { ApplyDto, CreateJobDto, JobsQueryDto } from './job-board.dto';
import { jobInclude, openJobs, personSelect, toJob } from './job-view';

const MAX_OPEN_JOBS = 10;

/** The jobs board: anyone posts work for free, artists apply with credits, and hiring makes a commission. */
@Injectable()
export class JobBoardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
    private readonly pricing: PricingService,
    private readonly commissions: CommissionsService,
    private readonly experience: ExperienceService,
    private readonly realtime: RealtimeService,
  ) {}

  // ───────────── Reads ─────────────

  async list(q: JobsQueryDto) {
    const where: Prisma.JobPostWhereInput = {
      ...openJobs(),
      ...(q.category ? { category: q.category } : {}),
      ...(q.form ? { form: q.form } : {}),
      ...(q.q ? { OR: [{ title: { contains: q.q, mode: 'insensitive' } }, { description: { contains: q.q, mode: 'insensitive' } }] } : {}),
    };
    const orderBy: Prisma.JobPostOrderByWithRelationInput[] =
      q.sort === 'budget' ? [{ budgetMaxCents: 'desc' }, { createdAt: 'desc' }] : q.sort === 'deadline' ? [{ deadline: 'asc' }] : [{ createdAt: 'desc' }];
    const [rows, total] = await Promise.all([
      this.prisma.jobPost.findMany({ where, include: jobInclude, orderBy, ...skipTake(q.page, q.limit) }),
      this.prisma.jobPost.count({ where }),
    ]);
    return paginate(rows.map(toJob), total, q.page, q.limit);
  }

  /** The viewer's own side: jobs they posted and jobs they applied to. */
  async mine(user: AuthUser) {
    const [posted, applied] = await Promise.all([
      this.prisma.jobPost.findMany({ where: { posterId: user.id }, include: jobInclude, orderBy: { createdAt: 'desc' }, take: 50 }),
      this.prisma.jobApplication.findMany({ where: { artistId: user.id }, include: { job: { include: jobInclude } }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    return { posted: posted.map(toJob), applied: applied.map(({ job, ...a }) => ({ ...a, job: toJob(job) })) };
  }

  async get(id: string, viewer?: AuthUser) {
    const row = await this.prisma.jobPost.findUnique({ where: { id }, include: jobInclude });
    const isPoster = !!viewer && row?.posterId === viewer.id;
    const mine = viewer && row ? await this.prisma.jobApplication.findUnique({ where: { jobId_artistId: { jobId: id, artistId: viewer.id } } }) : null;
    // Taken down: only the people involved still see it.
    if (!row || (row.status === 'REMOVED' && !isPoster && !mine)) throw new NotFoundException('This job is no longer here');
    const { creditsPerApplication } = await this.pricing.get();
    return {
      ...toJob(row),
      isPoster,
      removedNote: isPoster ? row.removedNote : null,
      creditsPerApplication,
      myApplication: mine,
      myCredits: viewer ? (await this.prisma.user.findUniqueOrThrow({ where: { id: viewer.id }, select: { jobCredits: true } })).jobCredits : 0,
      applications: isPoster ? await this.applicants(id) : [],
      canReopen: isPoster && (await this.reopenable(row)),
    };
  }

  /** What the poster compares: the offer, and how the artist is rated. */
  private async applicants(jobId: string) {
    const rows = await this.prisma.jobApplication.findMany({
      where: { jobId, status: { not: 'WITHDRAWN' } },
      orderBy: { createdAt: 'asc' },
      include: { artist: personSelect },
    });
    const ratings = await this.prisma.review.groupBy({
      by: ['artistId'],
      where: { artistId: { in: rows.map((r) => r.artistId) }, isHidden: false },
      _avg: { rating: true },
      _count: true,
    });
    const experience = await this.experience.ofMany(rows.map((r) => r.artistId));
    return rows.map(({ creditsUsed: _credits, ...a }) => {
      const r = ratings.find((x) => x.artistId === a.artistId);
      return { ...a, rating: r?._avg.rating ? Math.round(r._avg.rating * 10) / 10 : null, reviewCount: r?._count ?? 0, experience: experience.get(a.artistId)! };
    });
  }

  // ───────────── Poster ─────────────

  async create(user: AuthUser, dto: CreateJobDto) {
    if (!user.adultConfirmed) throw new ForbiddenException('Confirm you are 18 or older to post a job');
    if (dto.budgetMaxCents < dto.budgetMinCents) throw new BadRequestException('The highest budget must be at least the lowest');
    const deadline = new Date(dto.deadline);
    if (deadline < startOfToday()) throw new BadRequestException('The last day to apply must be today or later');
    const neededBy = dto.neededBy ? new Date(dto.neededBy) : null;
    if (neededBy && neededBy <= deadline) throw new BadRequestException('The day you need it must be after the last day to apply');
    if ((await this.prisma.jobPost.count({ where: { posterId: user.id, status: 'OPEN' } })) >= MAX_OPEN_JOBS) {
      throw new ConflictException(`You can have ${MAX_OPEN_JOBS} open jobs at once. Close one first.`);
    }
    const job = await this.prisma.jobPost.create({
      data: { ...dto, description: plainText(dto.description), deadline, neededBy, posterId: user.id },
      select: { id: true },
    });
    this.realtime.staffChanged('jobs');
    return this.get(job.id, user);
  }

  async close(user: AuthUser, id: string) {
    await this.ownJob(user, id);
    await this.move(id, 'OPEN', 'CLOSED');
    return this.get(id, user);
  }

  /** Back on the board: after closing it by hand, or when the chosen artist or the poster backed out before paying. */
  async reopen(user: AuthUser, id: string) {
    const job = await this.ownJob(user, id);
    if (!(await this.reopenable(job))) throw new ConflictException('This job can no longer be reopened. Post it again with a new date.');
    await this.move(id, job.status, 'OPEN');
    return this.get(id, user);
  }

  private async reopenable(job: JobPost): Promise<boolean> {
    if (job.deadline < startOfToday()) return false;
    if (job.status === 'CLOSED') return true;
    if (job.status !== 'FILLED') return false;
    const running = await this.prisma.jobApplication.count({
      where: { jobId: job.id, status: 'CHOSEN', commission: { status: { notIn: ['DECLINED', 'CANCELLED'] } } },
    });
    return running === 0;
  }

  async hire(user: AuthUser, id: string, applicationId: string) {
    const job = await this.ownJob(user, id);
    const application = await this.prisma.jobApplication.findFirst({
      where: { id: applicationId, jobId: id, status: 'SENT' },
      include: { artist: { select: { displayName: true, isActive: true, sellingPausedAt: true } } },
    });
    if (!application) throw new NotFoundException('This application is no longer there');
    if (!application.artist.isActive || application.artist.sellingPausedAt) throw new ConflictException('This artist is not taking new orders right now');

    const commissionId = await this.prisma.$transaction(async (tx) => {
      const res = await tx.jobPost.updateMany({ where: { id, status: 'OPEN' }, data: { status: 'FILLED' } });
      if (res.count !== 1) throw new ConflictException('This job is not open any more');
      const commission = await this.commissions.createFromJob(job, application, application.artist.displayName, tx);
      const chosen = await tx.jobApplication.updateMany({ where: { id: applicationId, status: 'SENT' }, data: { status: 'CHOSEN', commissionId: commission } });
      if (chosen.count !== 1) throw new ConflictException('This artist just withdrew their application');
      return commission;
    });

    await this.realtime.notify(application.artistId, {
      text: `You were chosen for “${job.title}”. The work starts once ${user.displayName} has paid.`,
      link: `/commissions/${commissionId}`,
      topic: 'commissions',
    }, user.id);
    const others = await this.prisma.jobApplication.findMany({ where: { jobId: id, status: 'SENT' }, select: { artistId: true } });
    for (const o of others) await this.realtime.notify(o.artistId, { text: `Another artist was chosen for “${job.title}”.`, link: `/jobs/${id}`, topic: 'jobs' });
    return { commissionId };
  }

  // ───────────── Artist ─────────────

  async apply(user: AuthUser, id: string, dto: ApplyDto) {
    if (!user.adultConfirmed) throw new ForbiddenException('Confirm you are 18 or older to apply for jobs');
    const dueDate = new Date(dto.dueDate);
    if (dueDate <= startOfToday()) throw new BadRequestException('The finish date must be in the future');
    const me = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { sellingPausedAt: true } });
    if (me.sellingPausedAt) throw new ForbiddenException('Applying for jobs needs the artist plan. Pay for it to apply.');
    const { creditsPerApplication } = await this.pricing.get();

    const job = await this.prisma.$transaction(async (tx) => {
      // Locked, so two artists can't take the last spot together.
      await tx.$queryRaw`SELECT id FROM job_posts WHERE id = ${id}::uuid FOR UPDATE`;
      const row = await tx.jobPost.findUnique({ where: { id }, include: jobInclude });
      if (!row || row.status === 'REMOVED') throw new NotFoundException('This job is no longer here');
      if (row.posterId === user.id) throw new BadRequestException('You posted this job');
      if (await tx.jobApplication.count({ where: { jobId: id, artistId: user.id } })) throw new ConflictException('You already applied to this job');
      const view = toJob(row);
      if (!view.acceptsApplications) throw new ConflictException(view.openSpots === 0 ? 'All application spots are taken' : 'This job is closed for applications');
      const time = timeFrame(row.form, dueDate, dto.deliveryDays);
      if (time.workDueDate <= startOfToday()) throw new BadRequestException(`That leaves no time for the work: delivery takes ${time.deliveryDays} days of it`);
      await this.credits.spend(tx, user.id, creditsPerApplication, id);
      await tx.jobApplication.create({
        data: { jobId: id, artistId: user.id, message: plainText(dto.message), priceCents: dto.priceCents, dueDate, deliveryDays: time.deliveryDays, creditsUsed: creditsPerApplication },
      });
      return row;
    });
    await this.realtime.notify(job.posterId, {
      text: `${user.displayName} applied to “${job.title}” for ${formatMoney(dto.priceCents)}`,
      link: `/jobs/${id}`,
      topic: 'jobs',
    }, user.id);
    this.realtime.usersChanged([job.posterId, user.id], 'jobs');
    return this.get(id, user);
  }

  /** Credits stay spent: they paid for applying, not for being chosen. */
  async withdraw(user: AuthUser, id: string) {
    const res = await this.prisma.jobApplication.updateMany({ where: { jobId: id, artistId: user.id, status: 'SENT' }, data: { status: 'WITHDRAWN' } });
    if (res.count !== 1) throw new ConflictException('There is no open application to withdraw');
    const job = await this.prisma.jobPost.findUniqueOrThrow({ where: { id }, select: { posterId: true } });
    this.realtime.usersChanged([job.posterId], 'jobs');
    return this.get(id, user);
  }

  // ───────────── Helpers ─────────────

  private async ownJob(user: AuthUser, id: string): Promise<JobPost> {
    const job = await this.prisma.jobPost.findUnique({ where: { id } });
    if (!job || job.posterId !== user.id) throw new NotFoundException('Job not found');
    return job;
  }

  private async move(id: string, from: JobStatus, to: JobStatus) {
    const res = await this.prisma.jobPost.updateMany({ where: { id, status: from }, data: { status: to } });
    if (res.count !== 1) throw new ConflictException('This job changed. Refresh and try again.');
  }
}
