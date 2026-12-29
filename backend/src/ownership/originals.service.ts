import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ArtworkPicturesService } from '../artworks/artwork-pictures.service';
import { can, type AuthUser } from '../common/interfaces/auth-user.interface';
import { PrismaService } from '../database/prisma.service';
import { StorageService } from '../storage/storage.service';
import type { NewEnvelopeDto, NewOriginalDto } from './dto/ownership.dto';
import { recordSelect } from './history';
import { MemberKeysService } from './member-keys.service';
import { ofWork } from './sale';
import { isSigned, sameHash, sha256, unb64 } from './signed';
import { TransfersService } from './transfers.service';

const MAGIC = Buffer.from('TULIOART\x01', 'latin1');

/** The locked full-size files of digital artworks. We store them, but can't open them. */
@Injectable()
export class OriginalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly keys: MemberKeysService,
    private readonly pictures: ArtworkPicturesService,
    private readonly transfers: TransfersService,
  ) {}

  /** Stores a file the artist locked, of an artwork or of a commission (`workId`). A new one takes the place of the old as long as nobody else owned it. */
  async add(user: AuthUser, workId: string, dto: NewOriginalDto, file: Express.Multer.File | undefined) {
    if (!file?.buffer.length) throw new BadRequestException('The locked file is missing');
    if (!file.buffer.subarray(0, MAGIC.length).equals(MAGIC)) throw new BadRequestException('This file is not locked. Update the Tulio app and try again.');
    const { old, commission } = await this.work(user, workId);
    const key = await this.keys.active(user.id);
    if (!key) throw new BadRequestException('Set up your account keys first');

    const fileHash = sha256(file.buffer);
    const statement = ['tulio/1/create', dto.id, workId, user.id, fileHash, dto.proofHash, sha256(unb64(dto.about))];
    if (!isSigned(key.publicEd, statement, dto.signature)) throw new BadRequestException('This original was not signed with your account keys');

    const { path } = await this.storage.upload('originals', 'locked', file.buffer, 'application/octet-stream');
    try {
      await this.prisma.$transaction(async (tx) => {
        if (old) {
          // Only the one we looked at: it may have been sold or replaced a moment ago.
          const { count } = await tx.original.deleteMany({ where: { id: old.id, ownerId: user.id, updatedAt: old.updatedAt, transfers: { none: { status: { in: commission ? ['OFFERED', 'ACCEPTED'] : ['WAITING', 'OFFERED'] } } } } });
          if (!count) throw new ConflictException('The original was changed a moment ago. Reload and try again.');
        }
        // One owner, so it is sold once more at most, however often the old kind of download was sold.
        for (const l of await tx.listing.findMany({ where: { artworkId: workId, type: 'DIGITAL', editionSize: null } })) {
          await tx.listing.update({ where: { id: l.id }, data: { editionSize: l.soldCount + 1 } });
        }
        await tx.original.create({
          data: {
            id: dto.id, ...(commission ? { commissionId: workId } : { artworkId: workId }), ownerId: user.id, path, size: file.buffer.length, fileHash, lock: dto.lock, about: dto.about, proofHash: dto.proofHash,
            envelopes: { create: { userId: user.id, keyId: key.id, sealed: dto.envelope } },
            records: { create: { number: 1, event: 'CREATED', toId: user.id, signerKeyId: key.id, statement: statement.join('\n'), signature: dto.signature } },
          },
        });
        // Replaced after it was handed in: the open transfer went with the old one.
        if (commission?.status === 'FINAL_PREVIEW') await this.transfers.openForCommission(tx, commission);
      });
    } catch (err) {
      await this.storage.remove([path]);
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw new ConflictException('This original was already stored. Reload the page.');
      throw err;
    }
    await this.storage.remove([old?.path]);
    // From now on its pictures are small and marked.
    if (!commission) await this.pictures.refresh(workId);
    return this.forOwner(user, workId);
  }

  /** What an original can be stored for right now: my own artwork, or the finished piece of a digital commission. */
  private async work(user: AuthUser, id: string) {
    const include = { original: { include: { _count: { select: { records: true } } } } };
    const artwork = await this.prisma.artwork.findUnique({ where: { id }, include });
    const commission = artwork ? null : await this.prisma.commission.findUnique({ where: { id }, include: { ...include, transfer: { select: { status: true } } } });
    const work = artwork ?? commission;
    if (!work || (commission && commission.artistId !== user.id)) throw new NotFoundException('Artwork not found');
    if (work.artistId !== user.id) throw new ForbiddenException('You can only change your own work');
    const old = work.original;
    if (old && (old.ownerId !== user.id || old._count.records > 1)) throw new ConflictException('This artwork has had another owner, so its original can’t be replaced');
    if (artwork) await this.assertNotSold(id);
    else if (commission && (commission.form !== 'DIGITAL' || commission.incompleteAt || !['COLOUR_PASS', 'FINAL_PREVIEW'].includes(commission.status) || (commission.transfer && commission.transfer.status !== 'WAITING'))) {
      throw new ConflictException('This step is not available right now. Refresh the page.');
    }
    return { old, commission };
  }

  /** While a buyer waits for it, the artist can't swap what they paid for. */
  private async assertNotSold(artworkId: string) {
    if (await this.prisma.ownershipTransfer.count({ where: { original: { artworkId }, status: { in: ['WAITING', 'OFFERED'] } } })) {
      throw new ConflictException('Someone has bought this artwork, so its original can’t be replaced');
    }
  }

  /** Everyone who owned it. Names are for the people in it: a buyer isn't shown to the world. */
  async history(user: AuthUser, artworkId: string) {
    const records = await this.prisma.ownershipRecord.findMany({ where: { original: ofWork(artworkId) }, orderBy: { number: 'asc' }, select: recordSelect });
    const staff = can(user, 'orders');
    if (!staff && !records.some((r) => r.from?.id === user.id || r.to?.id === user.id)) throw new NotFoundException('Artwork not found');
    return { records: records.map(({ number, event, from, to, createdAt, signature, acceptSignature }) => ({ number, event, from, to, createdAt, signed: !!signature, accepted: !!acceptSignature })) };
  }

  /** What the owner's device needs to open it. */
  async forOwner(user: AuthUser, artworkId: string) {
    const o = await this.prisma.original.findFirst({
      where: ofWork(artworkId),
      include: { envelopes: { where: { userId: user.id, key: { retiredAt: null } }, select: { sealed: true } } },
    });
    if (!o || o.ownerId !== user.id) throw new NotFoundException('You don’t own an original of this artwork');
    // No envelope: the account keys were replaced since, so the artwork key is needed once.
    return { id: o.id, lock: o.lock, about: o.about, envelope: o.envelopes[0]?.sealed ?? null, size: o.size, createdAt: o.createdAt };
  }

  /** The locked file, for the owner who can show they have the artwork key. */
  async file(user: AuthUser, id: string, proof: string): Promise<Buffer> {
    return this.storage.read((await this.proven(user, id, proof)).path);
  }

  /** Seals the artwork key for the owner's new account keys. */
  async newEnvelope(user: AuthUser, id: string, dto: NewEnvelopeDto) {
    const original = await this.proven(user, id, dto.proof);
    const key = await this.keys.active(user.id);
    if (!key) throw new BadRequestException('Set up your account keys first');
    const data = { keyId: key.id, sealed: dto.envelope, createdAt: new Date() };
    await this.prisma.keyEnvelope.upsert({ where: { originalId_userId: { originalId: id, userId: user.id } }, update: data, create: { originalId: id, userId: user.id, ...data } });
    return this.forOwner(user, (original.artworkId ?? original.commissionId)!);
  }

  private async proven(user: AuthUser, id: string, proof: string) {
    const original = await this.prisma.original.findUnique({ where: { id } });
    if (!original || original.ownerId !== user.id) throw new NotFoundException('You don’t own this original');
    if (!sameHash(sha256(unb64(proof)), original.proofHash)) throw new ForbiddenException('This is not the key of this artwork');
    return original;
  }
}
