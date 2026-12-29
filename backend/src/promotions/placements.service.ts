import { Injectable } from '@nestjs/common';
import type { Prisma, PromotionKind } from '@prisma/client';
import { artworkCardInclude, toArtworkCard } from '../artworks/artwork.mapper';
import { PUBLIC_ARTWORK } from '../artworks/visible';
import { PUBLIC_MEMBER, type AuthUser } from '../common/interfaces/auth-user.interface';
import { PrismaService } from '../database/prisma.service';
import { jobInclude, openJobs, toJob } from '../job-board/job-view';
import { SearchService } from '../search/search.service';
import type { PlacementQueryDto } from './promotions.dto';

/** What each place may show, and how many at most. */
const PLACES: Record<PlacementQueryDto['placement'], { kinds: PromotionKind[]; take: number }> = {
  feed: { kinds: ['ARTWORK', 'PROFILE', 'JOB', 'AD'], take: 3 },
  explore: { kinds: ['ARTWORK', 'PROFILE', 'AD'], take: 4 },
  jobs: { kinds: ['JOB', 'AD'], take: 3 },
};

/** Chooses which paid placements a page shows. A search or category only gets promotions that fit it. */
@Injectable()
export class PlacementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly search: SearchService,
  ) {}

  async pick({ placement, category, q }: PlacementQueryDto, viewer?: AuthUser) {
    const { kinds, take } = PLACES[placement];
    const now = new Date();
    const running = { status: 'ACTIVE', startsAt: { lte: now }, endsAt: { gt: now }, owner: PUBLIC_MEMBER } satisfies Prisma.PromotionWhereInput;
    const fits = await this.fits(kinds, category, q);
    if (!fits.length) return [];
    const all = await this.prisma.promotion.findMany({ where: { ...running, OR: fits }, select: { id: true, ownerId: true }, orderBy: { startsAt: 'desc' }, take: 500 });
    // One per person, picked at random. Then everyone has an equal chance, however many they run.
    const onePerOwner = new Map(shuffle(all).map((p) => [p.ownerId, p.id]));
    const chosen = shuffle([...onePerOwner.values()]).slice(0, take);
    if (!chosen.length) return [];
    const rows = await this.prisma.promotion.findMany({
      where: { id: { in: chosen } },
      include: {
        artwork: { include: artworkCardInclude(viewer?.id) },
        job: { include: jobInclude },
        owner: { select: { id: true, username: true, displayName: true, avatarUrl: true, bio: true, location: true, commissionsOpen: true } },
      },
    });
    void this.prisma.promotion.updateMany({ where: { id: { in: chosen }, ...(viewer ? { ownerId: { not: viewer.id } } : {}) }, data: { views: { increment: 1 } } }).catch(() => {});
    return rows.map((p) => ({
      id: p.id,
      kind: p.kind,
      artwork: p.artwork && toArtworkCard(p.artwork),
      job: p.job && toJob(p.job),
      profile: p.kind === 'PROFILE' ? p.owner : null,
      ad: p.kind === 'AD' ? { company: p.company, headline: p.headline, body: p.body, linkUrl: p.linkUrl, imageUrl: p.imageUrl } : null,
    }));
  }

  private async fits(kinds: PromotionKind[], category: PlacementQueryDto['category'], q?: string): Promise<Prisma.PromotionWhereInput[]> {
    const [works, people] = q
      ? await Promise.all([
          kinds.includes('ARTWORK') ? this.search.artworks(q) : null,
          kinds.includes('PROFILE') ? this.search.people(q) : null,
        ])
      : [null, null];
    const rules: Record<PromotionKind, Prisma.PromotionWhereInput | null> = {
      ARTWORK: {
        kind: 'ARTWORK',
        artwork: { ...PUBLIC_ARTWORK, isMature: false, aiGenerated: false, ...(category ? { category } : {}), ...(works ? { id: { in: [...works.keys()] } } : {}) },
      },
      // A profile has no category of its own, so it goes with the categories the artist publishes in.
      PROFILE: {
        kind: 'PROFILE',
        ...(people ? { ownerId: { in: [...people.keys()] } } : {}),
        ...(category ? { owner: { ...PUBLIC_MEMBER, artworks: { some: { ...PUBLIC_ARTWORK, category } } } } : {}),
      },
      JOB: {
        kind: 'JOB',
        job: { ...openJobs(), ...(category ? { category } : {}), ...(q ? { title: { contains: q, mode: 'insensitive' } } : {}) },
      },
      // Company ads aren't about a search, so results stay relevant without them.
      AD: q ? null : { kind: 'AD' },
    };
    return kinds.map((k) => rules[k]).filter((r) => r !== null);
  }
}

function shuffle<T>(list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
