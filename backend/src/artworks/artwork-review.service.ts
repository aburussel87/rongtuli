import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Artwork, ArtworkCheck, Prisma } from '@prisma/client';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { PrismaService } from '../database/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { SettingsService } from '../settings/settings.service';
import { AiDetectorService } from './ai-detector.service';
import { ArtworkPicturesService } from './artwork-pictures.service';

/** An AI check that takes longer than this was cut off, for example by a restart. */
const AI_CHECK_MAX_MS = 10 * 60_000;

/** Everything needs a check once, except work the artist says is AI-generated: that is labelled instead. */
export const needsCheck = (a: Pick<Artwork, 'aiGenerated' | 'approvedAt'>) => !a.aiGenerated && !a.approvedAt;

/** The one way for an artwork to become public: at once, or by way of the AI's or the staff's check. */
@Injectable()
export class ArtworkReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pictures: ArtworkPicturesService,
    private readonly realtime: RealtimeService,
    private readonly settings: SettingsService,
    private readonly detector: AiDetectorService,
  ) {}

  /** Publishes the work, or sends it for a check. */
  async publish(artwork: Artwork): Promise<void> {
    const check = await this.checkFor(artwork);
    if (check === 'AUTO') await this.goPublic(artwork);
    else await this.submit(artwork, check);
  }

  /** After a change: public work may need a check now, and waiting work may not need it any more. */
  async settle(id: string): Promise<void> {
    const artwork = await this.prisma.artwork.findUniqueOrThrow({ where: { id } });
    const wanted = needsCheck(artwork);
    if (artwork.status === 'PUBLISHED' && wanted) await this.publish(artwork);
    else if (artwork.status === 'PENDING' && !wanted) await this.goPublic(artwork);
  }

  /** Other pictures than these were let through. */
  async picturesChanged(id: string): Promise<void> {
    await this.prisma.artwork.update({ where: { id }, data: { approvedAt: null, aiPercent: null, aiCheckedAt: null } });
    const artwork = await this.prisma.artwork.findUniqueOrThrow({ where: { id } });
    // The AI is looking at the old pictures: start again.
    if (artwork.status === 'PENDING' && artwork.waitingFor === 'AI') await this.submit(artwork, 'AI');
    else await this.settle(id);
  }

  /** `seen`: the pictures the staff member looked at. */
  async approve(actor: AuthUser, id: string, seen: string[]) {
    const artwork = await this.waiting(id);
    const pictures = await this.prisma.artworkImage.findMany({ where: { artworkId: id }, select: { id: true } });
    if (!pictures.every((p) => seen.includes(p.id))) throw new ConflictException('The artist has added a picture since you opened this. Look at it again.');
    if (!(await this.letThrough(artwork, { status: 'PENDING' }))) throw new ConflictException('This artwork is no longer waiting for a check');
    return { id, title: artwork.title, status: 'PUBLISHED' };
  }

  /** Back to the artist's drafts, with the reason. They can answer differently or send it again. */
  async decline(actor: AuthUser, id: string, note: string) {
    const artwork = await this.waiting(id);
    const { count } = await this.prisma.artwork.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'DRAFT', waitingFor: null, reviewNote: note } });
    if (!count) throw new ConflictException('This artwork is no longer waiting for a check');
    await this.realtime.notify(
      artwork.artistId,
      { text: `“${artwork.title}” was not approved: ${note}`, link: '/studio/artworks', topic: 'artworks', push: 'always' },
      actor.id,
    );
    return { id, title: artwork.title, status: 'DRAFT' };
  }

  /** Staff ask the detector themselves. It decides nothing. */
  async askAi(id: string) {
    const artwork = await this.prisma.artwork.findUnique({ where: { id }, select: { title: true } });
    if (!artwork) throw new NotFoundException('Artwork not found');
    if (!this.detector.isSet) throw new ConflictException('No AI detector is connected yet');
    const aiPercent = await this.score(id);
    if (aiPercent === null) throw new ConflictException('The AI detector doesn’t answer right now. Try again later.');
    await this.prisma.artwork.update({ where: { id }, data: { aiPercent, aiCheckedAt: new Date() } });
    return { id, title: artwork.title, aiPercent };
  }

  /** Hands AI checks that never finished to staff. */
  async rescueStuck(): Promise<void> {
    const stuck = await this.prisma.artwork.findMany({
      where: { status: 'PENDING', waitingFor: 'AI', submittedAt: { lt: new Date(Date.now() - AI_CHECK_MAX_MS) } },
    });
    for (const a of stuck) await this.toStaff(a, null);
  }

  /** Whoever was turned down before is checked by staff again, whatever the setting is. */
  private async checkFor(artwork: Artwork): Promise<ArtworkCheck> {
    if (!needsCheck(artwork)) return 'AUTO';
    return artwork.reviewNote ? 'STAFF' : (await this.settings.get()).artworkCheck;
  }

  private async waiting(id: string): Promise<Artwork> {
    const artwork = await this.prisma.artwork.findUnique({ where: { id } });
    if (!artwork) throw new NotFoundException('Artwork not found');
    if (artwork.status !== 'PENDING') throw new ConflictException('This artwork is no longer waiting for a check');
    return artwork;
  }

  private async submit(artwork: Artwork, to: 'STAFF' | 'AI'): Promise<void> {
    if (artwork.status === 'PENDING' && artwork.waitingFor === 'STAFF') return;
    const sent = await this.prisma.artwork.update({ where: { id: artwork.id }, data: { status: 'PENDING', waitingFor: to, submittedAt: new Date() } });
    await this.pictures.refresh(artwork.id);
    if (to === 'STAFF') this.tellStaff(artwork);
    // The artist doesn't wait for this: their page shows the result as soon as it is there.
    else void this.checkWithAi(sent).catch(() => {});
  }

  private async checkWithAi(artwork: Artwork): Promise<void> {
    const percent = await this.score(artwork.id);
    const { aiLimitPercent } = await this.settings.get();
    if (percent === null || percent >= aiLimitPercent) return this.toStaff(artwork, percent);
    await this.letThrough(artwork, this.sameCheck(artwork), { aiPercent: percent, aiCheckedAt: new Date() });
  }

  private async toStaff(artwork: Artwork, aiPercent: number | null): Promise<void> {
    const { count } = await this.prisma.artwork.updateMany({
      where: { id: artwork.id, ...this.sameCheck(artwork) },
      data: { waitingFor: 'STAFF', aiPercent, aiCheckedAt: aiPercent === null ? null : new Date() },
    });
    if (!count) return;
    this.tellStaff(artwork);
    this.realtime.usersChanged([artwork.artistId], 'artworks');
  }

  /** Still the check that was started: not taken back, and no newer pictures. */
  private sameCheck = (a: Artwork): Prisma.ArtworkWhereInput => ({ status: 'PENDING', waitingFor: 'AI', submittedAt: a.submittedAt });

  private async score(id: string): Promise<number | null> {
    const readers = await this.pictures.readersWithoutMark(id);
    return this.detector.percent(readers);
  }

  private tellStaff(artwork: Artwork): void {
    this.realtime.staffChanged('artworks');
    this.realtime.staffNotice({ text: `Artwork to check: ${artwork.title}`, link: '/artworks', topic: 'artworks' });
  }

  /** The check went well. False when the artwork changed in the meantime. */
  private async letThrough(artwork: Artwork, only: Prisma.ArtworkWhereInput, extra: Prisma.ArtworkUpdateManyMutationInput = {}): Promise<boolean> {
    const now = new Date();
    const { count } = await this.prisma.artwork.updateMany({
      where: { id: artwork.id, ...only },
      data: { ...extra, status: 'PUBLISHED', waitingFor: null, approvedAt: now, reviewNote: null, publishedAt: artwork.publishedAt ?? now },
    });
    if (!count) return false;
    await this.nowPublic(artwork);
    this.realtime.staffChanged('artworks');
    const text = `“${artwork.title}” passed the check and is public now.`;
    const link = `/art/${artwork.slug}`;
    await this.realtime.notify(artwork.artistId, { text, link, topic: 'artworks', push: 'always', alert: { text, link } });
    return true;
  }

  private async goPublic(artwork: Artwork): Promise<void> {
    const now = new Date();
    await this.prisma.artwork.update({
      where: { id: artwork.id },
      // AI-generated work was never checked, so it needs one if the artist changes that answer.
      data: { status: 'PUBLISHED', waitingFor: null, publishedAt: artwork.publishedAt ?? now, approvedAt: artwork.aiGenerated ? null : (artwork.approvedAt ?? now) },
    });
    if (artwork.status === 'PUBLISHED') return this.pictures.dropClean(artwork.id);
    if (artwork.status === 'PENDING') this.realtime.staffChanged('artworks');
    await this.nowPublic(artwork);
  }

  private async nowPublic(artwork: Artwork): Promise<void> {
    await this.pictures.refresh(artwork.id);
    await this.pictures.dropClean(artwork.id);
    const followers = await this.prisma.follow.findMany({ where: { followeeId: artwork.artistId }, select: { followerId: true } });
    this.realtime.usersChanged([artwork.artistId, ...followers.map((f) => f.followerId)], 'artworks');
  }
}
