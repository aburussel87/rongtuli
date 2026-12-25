import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { paginate, skipTake } from '../common/utils/pagination';
import { TtlCache } from '../common/utils/ttl-cache';
import { PrismaService } from '../database/prisma.service';
import { artworkCardInclude, toArtworkCard } from './artwork.mapper';
import type { FeedQueryDto } from './dto/artwork.dto';
import { PUBLIC_ARTWORK } from './visible';
import { ACTION_POINTS, noTaste, rankFeed, type FeedTaste } from './feed-ranking';

const VISIBLE: Prisma.ArtworkWhereInput = { ...PUBLIC_ARTWORK, isMature: false };

/** Artworks considered for one feed: enough to scroll for a long time, cheap enough to score at once. */
const NEWEST = 400;
const NEWEST_FOLLOWED = 200;
const MOST_LIKED = 100;
/** How much of someone's history is read to learn their taste. */
const HISTORY = 300;

interface Order {
  ids: string[];
  at: Date;
}

/** The home feed. The scoring itself is in feed-ranking.ts. */
@Injectable()
export class FeedService {
  /**
   * The order is fixed for one visit, so posts don't jump or repeat while scrolling, liking or
   * following. Opening the feed again later ranks it afresh.
   */
  private readonly memberOrders = new TtlCache<Order>(30 * 60_000, 500);
  private readonly visitorOrder = new TtlCache<Order>(60_000, 1);

  constructor(private readonly prisma: PrismaService) {}

  async feed(q: FeedQueryDto, viewer?: AuthUser) {
    const limit = Math.min(q.limit, 30);
    // A caller that doesn't name its visit gets an order that lasts a minute.
    const load = q.load ?? String(Math.floor(Date.now() / 60_000));
    const order = viewer
      ? await this.memberOrders.get(`${viewer.id}:${load}`, () => this.rank(viewer, load, q.seen))
      : await this.visitorOrder.get('all', () => this.rank());

    // Published since the order was made: on top, newest first.
    const fresh = await this.prisma.artwork.findMany({
      where: { ...VISIBLE, publishedAt: { gt: order.at }, id: { notIn: order.ids } },
      orderBy: { publishedAt: 'desc' },
      select: { id: true },
      take: 20,
    });
    const all = [...fresh.map((a) => a.id), ...order.ids];
    const { skip, take } = skipTake(q.page, limit);
    const ids = all.slice(skip, skip + take);
    const [rows, follows] = await Promise.all([
      // Checked again: something may have been taken down since.
      this.prisma.artwork.findMany({ where: { ...VISIBLE, id: { in: ids } }, include: artworkCardInclude(viewer?.id) }),
      viewer ? this.followsOf(viewer.id) : [],
    ]);
    const followed = new Set(follows);
    const byId = new Map(rows.map((r) => [r.id, r]));
    const cards = ids.flatMap((id) => {
      const row = byId.get(id);
      if (!row) return [];
      return [{ ...toArtworkCard(row), suggested: !!viewer && row.artistId !== viewer.id && !followed.has(row.artistId) }];
    });
    return { ...paginate(cards, all.length, q.page, limit), followsAnyone: followed.size > 0 };
  }

  private async rank(viewer?: AuthUser, load = '', seen?: string): Promise<Order> {
    const at = new Date();
    const taste = viewer ? await this.tasteOf(viewer.id) : noTaste();
    if (seen) taste.seen = new Set(seen.split(','));

    const select = {
      id: true,
      artistId: true,
      category: true,
      tags: true,
      publishedAt: true,
      createdAt: true,
      _count: { select: { likes: true, saves: true, comments: { where: { isHidden: false } } } },
    } satisfies Prisma.ArtworkSelect;
    const newest = { publishedAt: 'desc' } as const;
    const sources = await Promise.all([
      this.prisma.artwork.findMany({ where: VISIBLE, orderBy: newest, take: NEWEST, select }),
      this.prisma.artwork.findMany({ where: VISIBLE, orderBy: { likes: { _count: 'desc' } }, take: MOST_LIKED, select }),
      taste.follows.size
        ? this.prisma.artwork.findMany({ where: { ...VISIBLE, artistId: { in: [...taste.follows] } }, orderBy: newest, take: NEWEST_FOLLOWED, select })
        : [],
    ]);
    const candidates = [...new Map(sources.flat().map((a) => [a.id, a])).values()];

    if (taste.follows.size && candidates.length) {
      const liked = await this.prisma.like.groupBy({
        by: ['artworkId'],
        where: { userId: { in: [...taste.follows] }, artworkId: { in: candidates.map((a) => a.id) } },
        _count: { artworkId: true },
      });
      taste.likedByFollowed = new Map(liked.map((l) => [l.artworkId, l._count.artworkId]));
    }

    const ids = rankFeed(
      candidates.map(({ _count, publishedAt, createdAt, ...a }) => ({ ...a, ..._count, publishedAt: publishedAt ?? createdAt })),
      taste,
      at.getTime(),
      load,
    );
    return { ids, at };
  }

  private async followsOf(userId: string): Promise<string[]> {
    const rows = await this.prisma.follow.findMany({ where: { followerId: userId }, select: { followeeId: true } });
    return rows.map((r) => r.followeeId);
  }

  /** What someone's likes, saves, comments, chats and purchases say about them. */
  private async tasteOf(userId: string): Promise<FeedTaste> {
    const recent = { orderBy: { createdAt: 'desc' }, take: HISTORY } as const;
    const artwork = { select: { artistId: true, category: true, tags: true } };
    const [follows, likes, saves, comments, chats, orders, commissions] = await Promise.all([
      this.followsOf(userId),
      this.prisma.like.findMany({ where: { userId }, ...recent, select: { artworkId: true, artwork } }),
      this.prisma.save.findMany({ where: { userId }, ...recent, select: { artworkId: true, artwork } }),
      this.prisma.comment.findMany({ where: { authorId: userId }, ...recent, select: { artwork: { select: { artistId: true } } } }),
      this.prisma.conversationParticipant.findMany({
        where: { userId: { not: userId }, conversation: { participants: { some: { userId } } } },
        orderBy: { conversation: { lastMessageAt: 'desc' } },
        take: HISTORY,
        select: { userId: true },
      }),
      this.prisma.order.findMany({ where: { buyerId: userId }, ...recent, select: { sellerId: true } }),
      this.prisma.commission.findMany({ where: { buyerId: userId }, ...recent, select: { artistId: true } }),
    ]);

    const taste = noTaste();
    taste.viewerId = userId;
    taste.follows = new Set(follows);
    const add = (artistId: string | null, points: number) => {
      if (artistId) taste.artistPoints.set(artistId, (taste.artistPoints.get(artistId) ?? 0) + points);
    };
    likes.forEach((l) => add(l.artwork.artistId, ACTION_POINTS.like));
    saves.forEach((s) => add(s.artwork.artistId, ACTION_POINTS.save));
    comments.forEach((c) => add(c.artwork.artistId, ACTION_POINTS.comment));
    chats.forEach((c) => add(c.userId, ACTION_POINTS.chat));
    orders.forEach((o) => add(o.sellerId, ACTION_POINTS.buy));
    commissions.forEach((c) => add(c.artistId, ACTION_POINTS.buy));

    const enjoyed = [...likes, ...saves];
    const share = 1 / Math.max(1, enjoyed.length);
    for (const e of enjoyed) {
      taste.reacted.add(e.artworkId);
      taste.categories.set(e.artwork.category, (taste.categories.get(e.artwork.category) ?? 0) + share);
      for (const tag of e.artwork.tags) taste.tags.set(tag, (taste.tags.get(tag) ?? 0) + share);
    }
    return taste;
  }
}
