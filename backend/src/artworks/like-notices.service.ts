import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { truncate } from '../common/utils/string';
import { PrismaService } from '../database/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

/** Liking again within this time doesn't notify again. */
const REPEAT_MS = 24 * 60 * 60_000;
/** One artwork pops up at most once in this time; the bell still updates on every like. */
const POPUP_GAP_MS = 60_000;
const MAX_REMEMBERED = 5_000;

export interface LikedArtwork {
  id: string;
  artistId: string;
  title: string;
  slug: string;
}

/**
 * Tells artists about likes, live in the bell and as a pop-up, never as a push. An artwork has one
 * entry ("Rafi and 4 others liked …") that moves to the top on a new like. Memory is per API instance.
 */
@Injectable()
export class LikeNoticesService {
  private readonly logger = new Logger(LikeNoticesService.name);
  private readonly told = new Map<string, number>();
  private readonly popped = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  /** Call after a like was added or removed. Never throws: the like itself already succeeded. */
  async changed(actor: AuthUser, artwork: LikedArtwork, liked: boolean): Promise<void> {
    if (actor.id === artwork.artistId) return;
    try {
      const text = await this.text(artwork);
      const entry = this.entryOf(artwork);
      const isNew = liked && this.passed(this.told, `${actor.id}:${artwork.id}`, REPEAT_MS);
      if (!text) {
        await this.prisma.notification.deleteMany({ where: entry });
      } else if (isNew) {
        await this.prisma.$transaction([
          this.prisma.notification.deleteMany({ where: entry }),
          this.prisma.notification.create({ data: { userId: artwork.artistId, text, link: linkTo(artwork) } }),
        ]);
      } else {
        const { count } = await this.prisma.notification.updateMany({ where: entry, data: { text } });
        // Unliked (which removed the entry) and liked again: put it back, without another pop-up.
        if (liked && !count) await this.prisma.notification.create({ data: { userId: artwork.artistId, text, link: linkTo(artwork) } });
      }
      this.realtime.usersChanged([artwork.artistId], 'notifications');
      if (isNew && this.passed(this.popped, artwork.id, POPUP_GAP_MS)) {
        this.realtime.toast([artwork.artistId], { text: `${actor.displayName} liked ${quoted(artwork)}`, link: linkTo(artwork) });
      }
    } catch (err) {
      this.logger.error(`Like notice failed: ${(err as Error).message}`);
    }
  }

  /** "Rafi liked “Dusk”", "Rafi and 4 others liked “Dusk”", or null when nobody else likes it. */
  private async text(artwork: LikedArtwork): Promise<string | null> {
    const where: Prisma.LikeWhereInput = { artworkId: artwork.id, userId: { not: artwork.artistId }, user: { isActive: true } };
    const [latest, count] = await Promise.all([
      this.prisma.like.findFirst({ where, orderBy: { createdAt: 'desc' }, select: { user: { select: { displayName: true } } } }),
      this.prisma.like.count({ where }),
    ]);
    if (!latest) return null;
    const others = count - 1;
    const who = others < 1 ? '' : others === 1 ? ' and 1 other' : ` and ${others} others`;
    return `${latest.user.displayName}${who} liked ${quoted(artwork)}`;
  }

  /** The artwork's like entry. Comments link to the same page, so they are told apart by wording. */
  private entryOf(artwork: LikedArtwork): Prisma.NotificationWhereInput {
    return {
      userId: artwork.artistId,
      link: linkTo(artwork),
      text: { contains: ' liked “' },
      NOT: { text: { contains: ' commented on “' } },
    };
  }

  /** True, and remembered from now, when `key` wasn't seen within `gapMs`. */
  private passed(seen: Map<string, number>, key: string, gapMs: number): boolean {
    const now = Date.now();
    if (now - (seen.get(key) ?? 0) < gapMs) return false;
    seen.delete(key);
    seen.set(key, now);
    // Oldest first, so the map can't grow without limit.
    if (seen.size > MAX_REMEMBERED) seen.delete(seen.keys().next().value as string);
    return true;
  }
}

const linkTo = (a: LikedArtwork) => `/art/${a.slug}`;
const quoted = (a: LikedArtwork) => `“${truncate(a.title, 120)}”`;
