import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { formatMoney } from '../common/utils/money';
import { isAvailable } from '../artworks/artwork.mapper';
import { isPublicArtwork } from '../artworks/visible';
import { ConversationsService } from '../conversations/conversations.service';
import { PrismaService } from '../database/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import type { AskDto } from './dto/ownership.dto';
import { person } from './history';

const listing = { select: { id: true, priceCents: true, soldCount: true, editionSize: true } } as const;
const include = {
  buyer: person,
  owner: person,
  listing,
  order: { select: { id: true, number: true, code: true } },
  message: { select: { conversationId: true } },
  artwork: {
    select: {
      id: true, slug: true, title: true, status: true, hiddenByPlan: true,
      artist: { select: { isActive: true } },
      images: { orderBy: { position: 'asc' as const }, take: 1, select: { url: true } },
      listings: { where: { type: 'DIGITAL' as const, isActive: true }, take: 1, ...listing },
      original: { select: { ownerId: true, transfers: { where: { status: { in: ['WAITING' as const, 'OFFERED' as const] } }, select: { id: true } } } },
    },
  },
} satisfies Prisma.OwnershipRequestInclude;
type Row = Prisma.OwnershipRequestGetPayload<{ include: typeof include }>;

/** Asking the owner of a digital work, in a chat, to sell it. The answer is a price only this buyer sees. */
@Injectable()
export class RequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly conversations: ConversationsService,
  ) {}

  async ask(user: AuthUser, artworkId: string, dto: AskDto) {
    const artwork = await this.prisma.artwork.findUnique({ where: { id: artworkId }, select: { ...include.artwork.select, artist: { select: { id: true, username: true, isActive: true } } } });
    if (!artwork || !isPublicArtwork(artwork)) throw new NotFoundException('Artwork not found');
    if (!artwork.original) throw new BadRequestException('This artwork has no digital original to own');
    if (artwork.original.ownerId === user.id) throw new BadRequestException('You already own it');
    if (artwork.original.ownerId !== artwork.artist.id || artwork.original.transfers.length) throw new ConflictException('This artwork already has a new owner');
    const open = await this.prisma.ownershipRequest.findFirst({ where: { artworkId, buyerId: user.id, status: { in: ['OPEN', 'PRICED'] } }, select: { message: { select: { conversationId: true } } } });
    if (open) return { conversationId: open.message.conversationId };

    const chat = await this.conversations.startDirect(user, artwork.artist.username);
    const body = [`I would like to own “${artwork.title}”.`, dto.note?.trim()].filter(Boolean).join('\n');
    try {
      await this.conversations.send(user, chat.id, { body }, [], { create: { artworkId, buyerId: user.id, ownerId: artwork.artist.id } });
    } catch (err) {
      // Asked twice at the same moment: the first one is in the chat.
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
    }
    return { conversationId: chat.id };
  }

  async get(user: AuthUser, id: string) {
    return this.toDto(await this.mine(user, id), user);
  }

  /** The owner names a price for this buyer. Naming another one changes it. */
  async price(user: AuthUser, id: string, priceCents: number) {
    const r = await this.open(user, id, 'owner');
    if (!this.available(r)) throw new ConflictException('This artwork can’t be sold any more');
    await this.prisma.$transaction(async (tx) => {
      const terms = { priceCents, editionSize: 1, soldCount: 0 };
      const listingId = r.listingId
        ? (await tx.listing.update({ where: { id: r.listingId }, data: terms })).id
        : (await tx.listing.create({ data: { ...terms, artworkId: r.artworkId, type: 'DIGITAL', name: 'Digital original, 1 of 1', isActive: false, reservedForId: r.buyerId, position: 99 } })).id;
      await this.answer(tx, id, { status: 'PRICED', listingId });
    });
    return this.told(user, r, r.buyerId, `${user.displayName} offers you “${r.artwork.title}” for ${formatMoney(priceCents)}.`);
  }

  async decline(user: AuthUser, id: string) {
    const r = await this.open(user, id, 'owner');
    await this.close(r, 'DECLINED');
    return this.told(user, r, r.buyerId, `${user.displayName} doesn’t want to sell “${r.artwork.title}” right now.`);
  }

  async withdraw(user: AuthUser, id: string) {
    const r = await this.open(user, id, 'buyer');
    await this.close(r, 'WITHDRAWN');
    return this.told(user, r, r.ownerId, `${user.displayName} no longer asks for “${r.artwork.title}”.`);
  }

  // ───────────── Helpers ─────────────

  private close(r: Row, status: 'DECLINED' | 'WITHDRAWN') {
    return this.prisma.$transaction(async (tx) => {
      await this.answer(tx, r.id, { status, listingId: null });
      if (r.listingId) await tx.listing.delete({ where: { id: r.listingId } });
    });
  }

  private async answer(tx: Prisma.TransactionClient, id: string, data: Prisma.OwnershipRequestUncheckedUpdateManyInput) {
    const { count } = await tx.ownershipRequest.updateMany({ where: { id, status: { in: ['OPEN', 'PRICED'] } }, data });
    if (!count) throw new ConflictException('This request was already answered');
  }

  private async told(user: AuthUser, r: Row, to: string, text: string) {
    await this.realtime.notify(to, { text, link: `/messages/${r.message.conversationId}`, topic: 'ownership', push: 'orders' }, user.id);
    this.realtime.usersChanged([r.buyerId, r.ownerId], 'ownership');
    return this.get(user, r.id);
  }

  private async mine(user: AuthUser, id: string) {
    const r = await this.prisma.ownershipRequest.findUnique({ where: { id }, include });
    if (!r || (r.buyerId !== user.id && r.ownerId !== user.id)) throw new NotFoundException('Request not found');
    return r;
  }

  private async open(user: AuthUser, id: string, side: 'owner' | 'buyer') {
    const r = await this.mine(user, id);
    if ((side === 'owner' ? r.ownerId : r.buyerId) !== user.id) throw new NotFoundException('Request not found');
    if (r.status !== 'OPEN' && r.status !== 'PRICED') throw new ConflictException('This request was already answered');
    return r;
  }

  private available = ({ artwork: a, ownerId }: Row) => isPublicArtwork(a) && a.original?.ownerId === ownerId && !a.original.transfers.length;

  private toDto(r: Row, user: AuthUser) {
    const available = this.available(r);
    const publicListing = r.artwork.listings.find(isAvailable) ?? null;
    // Their own price first, else the one everybody sees.
    const offer = r.status === 'PRICED' ? r.listing : publicListing;
    return {
      id: r.id,
      status: r.status,
      side: r.buyerId === user.id ? ('buyer' as const) : ('owner' as const),
      buyer: r.buyer,
      artwork: { id: r.artwork.id, slug: r.artwork.slug, title: r.artwork.title, imageUrl: r.artwork.images[0]?.url ?? null },
      available,
      priceCents: offer?.priceCents ?? null,
      listingId: available && offer && (r.status === 'OPEN' || r.status === 'PRICED') ? offer.id : null,
      order: r.order,
    };
  }
}
