import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { FREE_ARTWORKS } from '../pricing/free-plan';

type Db = Prisma.TransactionClient;

/** Works that take a place. What moderators removed doesn't. */
const counted = (artistId: string) => ({ artistId, status: { not: 'REMOVED' } }) satisfies Prisma.ArtworkWhereInput;

/**
 * The free plan: which artworks stay when an artist has no paid plan. `hiddenByPlan` marks the
 * others, `ArtistPlan.keptAt` that the artist chose. Whether someone is on it is up to PlansService.
 */
@Injectable()
export class FreePlanService {
  constructor(private readonly prisma: PrismaService) {}

  /** One change at a time per artist: uploading, choosing, paying and the timed check. */
  lock(tx: Db, userId: string) {
    return tx.$queryRaw`SELECT 1 FROM "users" WHERE "id" = ${userId}::uuid FOR UPDATE`;
  }

  async usage(artistId: string) {
    const [artworks, published, hidden] = await Promise.all([
      this.prisma.artwork.count({ where: counted(artistId) }),
      this.prisma.artwork.count({ where: { artistId, status: 'PUBLISHED' } }),
      this.prisma.artwork.count({ where: { artistId, status: 'PUBLISHED', hiddenByPlan: true } }),
    ]);
    return { artworks, published, hidden };
  }

  /** Without a choice the newest stay, so an artist's page is never empty. */
  async apply(tx: Db, artistId: string): Promise<void> {
    await this.show(tx, artistId, await this.newest(tx, artistId, FREE_ARTWORKS));
  }

  /** Everything is back, and a later choice is possible again. */
  async lift(tx: Db, artistId: string): Promise<void> {
    await tx.artwork.updateMany({ where: { artistId, hiddenByPlan: true }, data: { hiddenByPlan: false } });
    await tx.artistPlan.updateMany({ where: { userId: artistId, keptAt: { not: null } }, data: { keptAt: null } });
  }

  async assertRoom(tx: Db, artistId: string, price: string): Promise<void> {
    await this.lock(tx, artistId);
    if ((await tx.artwork.count({ where: counted(artistId) })) >= FREE_ARTWORKS) {
      throw new ForbiddenException(`The free plan has room for ${FREE_ARTWORKS} artworks. Pay for the artist plan (${price} a month) to upload more.`);
    }
  }

  /** After a deletion: a free place goes to the next newest, unless the artist chose which ones stay. */
  async afterDelete(artistId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.lock(tx, artistId);
      const me = await tx.user.findUniqueOrThrow({ where: { id: artistId }, select: { sellingPausedAt: true, plan: { select: { keptAt: true } } } });
      if (!me.sellingPausedAt) return;
      const fits = (await tx.artwork.count({ where: counted(artistId) })) <= FREE_ARTWORKS;
      if (fits || !me.plan?.keptAt) await this.apply(tx, artistId);
    });
  }

  /** The artist chooses which published works stay. Once, until they have paid again. */
  async choose(tx: Db, artistId: string, chosen: string[]): Promise<void> {
    await this.lock(tx, artistId);
    const plan = await tx.artistPlan.findUnique({ where: { userId: artistId }, select: { keptAt: true } });
    if (plan?.keptAt) throw new ConflictException('You already chose. You can choose again after your next paid plan.');
    const published = await tx.artwork.findMany({ where: { artistId, status: 'PUBLISHED' }, select: { id: true } });
    if (published.length <= FREE_ARTWORKS) throw new BadRequestException('All your published artworks are already shown');
    const ids = [...new Set(chosen)];
    if (ids.length !== FREE_ARTWORKS) throw new BadRequestException(`Choose ${FREE_ARTWORKS} artworks`);
    if (!ids.every((id) => published.some((a) => a.id === id))) throw new BadRequestException('Choose from your own published artworks');
    await this.show(tx, artistId, ids);
    const keptAt = new Date();
    await tx.artistPlan.upsert({ where: { userId: artistId }, update: { keptAt }, create: { userId: artistId, keptAt } });
  }

  private async show(tx: Db, artistId: string, ids: string[]): Promise<void> {
    await tx.artwork.updateMany({ where: { artistId, id: { in: ids } }, data: { hiddenByPlan: false } });
    await tx.artwork.updateMany({ where: { artistId, id: { notIn: ids }, status: { not: 'REMOVED' } }, data: { hiddenByPlan: true } });
  }

  private async newest(tx: Db, artistId: string, take: number): Promise<string[]> {
    const published = await tx.artwork.findMany({ where: { artistId, status: 'PUBLISHED' }, orderBy: { publishedAt: 'desc' }, take, select: { id: true } });
    const drafts = await tx.artwork.findMany({ where: { artistId, status: { in: ['DRAFT', 'PENDING'] } }, orderBy: { createdAt: 'desc' }, take: take - published.length, select: { id: true } });
    return [...published, ...drafts].map((a) => a.id);
  }
}
