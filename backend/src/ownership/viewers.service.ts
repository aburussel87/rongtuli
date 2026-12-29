import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PUBLIC_MEMBER, type AuthUser } from '../common/interfaces/auth-user.interface';
import { PrismaService } from '../database/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { StorageService } from '../storage/storage.service';
import type { ShareDto } from './dto/ownership.dto';
import { person } from './history';
import { MemberKeysService } from './member-keys.service';

const MAX_VIEWERS = 50;

/** Looking at an original without owning it. Kept apart from ownership on purpose. */
@Injectable()
export class ViewersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly realtime: RealtimeService,
    private readonly keys: MemberKeysService,
  ) {}

  async list(user: AuthUser, id: string) {
    await this.owned(user, id);
    const rows = await this.prisma.originalViewer.findMany({ where: { originalId: id }, orderBy: { createdAt: 'asc' }, select: { createdAt: true, key: { select: { retiredAt: true } }, user: person } });
    return { viewers: rows.map((r) => ({ ...r.user, since: r.createdAt, shareAgain: r.key.retiredAt !== null })) };
  }

  /** Someone's public keys, to seal for them. */
  async keysOf(user: AuthUser, id: string, username: string) {
    await this.owned(user, id);
    const member = await this.prisma.user.findFirst({ where: { username: username.trim().replace(/^@/, '').toLowerCase(), ...PUBLIC_MEMBER }, ...person });
    if (!member) throw new NotFoundException('We don’t know that username');
    if (member.id === user.id) throw new BadRequestException('You already own it');
    const key = await this.keys.active(member.id);
    if (!key) throw new BadRequestException(`${member.displayName} has no account keys yet. They can make them in Settings.`);
    return { member, publicX: key.publicX, publicEd: key.publicEd };
  }

  async share(user: AuthUser, id: string, dto: ShareDto) {
    const original = await this.owned(user, id);
    const key = await this.keys.active(dto.userId);
    if (!key || key.publicX !== dto.toX || dto.userId === user.id) throw new ConflictException('Their account keys have changed. Try again.');
    if ((await this.prisma.originalViewer.count({ where: { originalId: id } })) >= MAX_VIEWERS) throw new BadRequestException(`You can share it with up to ${MAX_VIEWERS} people`);
    const data = { keyId: key.id, sealed: dto.sealed, createdAt: new Date() };
    await this.prisma.originalViewer.upsert({ where: { originalId_userId: { originalId: id, userId: dto.userId } }, update: data, create: { originalId: id, userId: dto.userId, ...data } });
    await this.realtime.notify(dto.userId, { text: `${user.displayName} lets you see the original of “${original.artwork.title}”.`, link: `/art/${original.artwork.slug}`, topic: 'ownership' }, user.id);
    return this.list(user, id);
  }

  async stop(user: AuthUser, id: string, userId: string) {
    await this.owned(user, id);
    await this.prisma.originalViewer.deleteMany({ where: { originalId: id, userId } });
    this.realtime.usersChanged([userId], 'ownership');
    return this.list(user, id);
  }

  /** What a viewer's device needs to open it. */
  async shared(user: AuthUser, artworkId: string) {
    const row = await this.prisma.originalViewer.findFirst({
      where: { userId: user.id, original: { artworkId } },
      select: { sealed: true, key: { select: { retiredAt: true } }, original: { select: { id: true, about: true, size: true, owner: person } } },
    });
    if (!row) throw new NotFoundException('This original isn’t shared with you');
    if (row.key.retiredAt) throw new ConflictException('Your account keys are new. Ask the owner to share it again.');
    return { ...row.original, sealed: row.sealed };
  }

  async file(user: AuthUser, id: string): Promise<Buffer> {
    const row = await this.prisma.originalViewer.findUnique({ where: { originalId_userId: { originalId: id, userId: user.id } }, select: { original: { select: { path: true } } } });
    if (!row) throw new NotFoundException('This original isn’t shared with you any more');
    return this.storage.read(row.original.path);
  }

  private async owned(user: AuthUser, id: string) {
    const original = await this.prisma.original.findUnique({ where: { id }, include: { artwork: { select: { title: true, slug: true } } } });
    if (!original || original.ownerId !== user.id) throw new NotFoundException('You don’t own this original');
    // Commissioned work has no page where someone else could look at it.
    if (!original.artwork) throw new BadRequestException('A commissioned piece can’t be shared');
    return { ...original, artwork: original.artwork };
  }
}
