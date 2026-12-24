import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { can, type AuthUser } from '../common/interfaces/auth-user.interface';
import { paginate, skipTake } from '../common/utils/pagination';
import { plainText } from '../common/utils/sanitize';
import { truncate } from '../common/utils/string';
import { RealtimeService } from '../realtime/realtime.service';
import { ArtworksService } from './artworks.service';

const commentSelect = {
  id: true,
  body: true,
  createdAt: true,
  author: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
} as const;

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly artworks: ArtworksService,
    private readonly realtime: RealtimeService,
  ) {}

  async list(artworkId: string, page: number, limit: number) {
    const where = { artworkId, isHidden: false, artwork: { status: 'PUBLISHED' as const } };
    const [rows, total] = await Promise.all([
      this.prisma.comment.findMany({ where, orderBy: { createdAt: 'desc' }, select: commentSelect, ...skipTake(page, limit) }),
      this.prisma.comment.count({ where }),
    ]);
    return paginate(rows, total, page, limit);
  }

  async create(user: AuthUser, artworkId: string, body: string) {
    const artwork = await this.artworks.findVisible(artworkId, user);
    if (!artwork.allowComments) throw new ForbiddenException('The artist has turned off comments on this work');
    const text = plainText(body);
    if (!text) throw new ForbiddenException('Comment cannot be empty');
    const comment = await this.prisma.comment.create({
      data: { artworkId, authorId: user.id, body: text },
      select: commentSelect,
    });
    this.realtime.commentAdded({ artworkId, comment });
    await this.realtime.notify(
      artwork.artistId,
      { text: `${user.displayName} commented on “${artwork.title}”: ${truncate(text, 80)}`, link: `/art/${artwork.slug}` },
      user.id,
    );
    return comment;
  }

  /** The author, the artwork's artist, or staff may remove a comment. */
  async remove(user: AuthUser, id: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id },
      select: { id: true, authorId: true, artworkId: true, artwork: { select: { artistId: true } } },
    });
    if (!comment) throw new NotFoundException('Comment not found');
    if (comment.authorId !== user.id && comment.artwork.artistId !== user.id && !can(user, 'reports')) {
      throw new ForbiddenException('You cannot delete this comment');
    }
    await this.prisma.comment.delete({ where: { id } });
    this.realtime.commentRemoved(comment.artworkId, id);
    return { id, deleted: true };
  }
}
