import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PayoutsService } from '../payouts/payouts.service';
import { CommissionsService } from '../commissions/commissions.service';
import { DeadlinesService } from '../commissions/deadlines.service';
import { OrdersService } from '../shop/orders.service';
import { PlansService } from '../plans/plans.service';
import { SessionsService } from '../auth/sessions.service';
import { ArtworkReviewService } from '../artworks/artwork-review.service';
import { SearchIndexService } from '../search/search-index.service';

const EVERY_MS = 5 * 60_000;
const AUTO_DELIVER_DAYS = 21;
// Arbitrary constant identifying this job in pg_try_advisory_lock.
const LOCK_KEY = 74_201_337;

/**
 * Timed work: silent buyers counted as confirmed, payments released, long-shipped orders marked
 * delivered, unanswered commission requests, commissions whose time runs out, and artist plans falling due.
 * A Postgres advisory lock makes sure only one API instance runs a cycle at a time.
 */
@Injectable()
export class JobsService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(JobsService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly payouts: PayoutsService,
    private readonly commissions: CommissionsService,
    private readonly deadlines: DeadlinesService,
    private readonly orders: OrdersService,
    private readonly sessions: SessionsService,
    private readonly plans: PlansService,
    private readonly searchIndex: SearchIndexService,
    private readonly review: ArtworkReviewService,
  ) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => void this.tick(), EVERY_MS);
    setTimeout(() => void this.tick(), 15_000).unref();
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async tick(): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        const [{ locked }] = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(${LOCK_KEY}) AS locked`;
        if (!locked) return;
        const delivered = await this.autoDeliver();
        const expired = await this.commissions.expireUnanswered();
        const timed = await this.deadlines.tick();
        const confirmed = (await this.orders.confirmSilent()) + (await this.commissions.confirmSilent());
        await this.plans.sync();
        await this.review.rescueStuck();
        const released = await this.payouts.releaseDue();
        await this.sessions.removeExpired();
        if (delivered + expired + timed + confirmed + released > 0) {
          this.logger.log(`jobs: delivered=${delivered} expiredRequests=${expired} deadlines=${timed} confirmed=${confirmed} payouts=${released}`);
        }
      }, { timeout: 120_000 });
    } catch (err) {
      this.logger.error(`job cycle failed: ${(err as Error).message}`);
    }
    // Outside the transaction: this waits on Cloudflare.
    await this.searchIndex.refresh();
  }

  /** Orders shipped long ago that the seller never marked count as delivered; the buyer's days to answer start then. */
  private async autoDeliver(): Promise<number> {
    const stale = await this.prisma.order.findMany({
      where: { status: 'SHIPPED', shippedAt: { lt: new Date(Date.now() - AUTO_DELIVER_DAYS * 86_400_000) } },
      select: { id: true },
    });
    for (const o of stale) await this.orders.markDelivered(null, o.id);
    return stale.length;
  }
}
