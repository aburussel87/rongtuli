import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

export const LIBRARY_KINDS = ['media', 'files', 'links'] as const;
export type LibraryKind = (typeof LIBRARY_KINDS)[number];

const PAGE = 40;
const LINK_RE = /https?:\/\/[^\s<]+/gi;
const sender = { select: { id: true, displayName: true } } as const;

export interface LibraryItem {
  messageId: string;
  createdAt: Date;
  sender: { id: string; displayName: string } | null;
  file?: { id: string; kind: 'IMAGE' | 'FILE'; name: string; size: number; width: number | null; height: number | null };
  url?: string;
}

/** Everything shared in a chat, newest first, a page at a time. The caller checks who may see the chat. */
@Injectable()
export class ChatLibraryService {
  constructor(private readonly prisma: PrismaService) {}

  async page(conversationId: string, kind: LibraryKind, cursor?: string): Promise<{ items: LibraryItem[]; nextCursor: string | null }> {
    const page = { take: PAGE + 1, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) };
    if (kind === 'links') {
      const rows = await this.prisma.message.findMany({
        where: { conversationId, deletedAt: null, isSystem: false, body: { contains: 'http', mode: 'insensitive' } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { id: true, body: true, createdAt: true, sender },
        ...page,
      });
      const shown = rows.slice(0, PAGE);
      return {
        items: shown.flatMap((m) => linksIn(m.body).map((url) => ({ messageId: m.id, createdAt: m.createdAt, sender: m.sender, url }))),
        nextCursor: rows.length > PAGE ? shown[PAGE - 1].id : null,
      };
    }
    const rows = await this.prisma.messageAttachment.findMany({
      where: { kind: kind === 'media' ? 'IMAGE' : 'FILE', message: { conversationId, deletedAt: null } },
      orderBy: [{ message: { createdAt: 'desc' } }, { position: 'asc' }, { id: 'desc' }],
      select: { id: true, kind: true, name: true, size: true, width: true, height: true, message: { select: { id: true, createdAt: true, sender } } },
      ...page,
    });
    const shown = rows.slice(0, PAGE);
    return {
      items: shown.map(({ message, ...file }) => ({ messageId: message.id, createdAt: message.createdAt, sender: message.sender, file })),
      nextCursor: rows.length > PAGE ? shown[PAGE - 1].id : null,
    };
  }
}

/** The links in a text, each once, without the full stop or bracket that follows them. */
const linksIn = (body: string) => [...new Set((body.match(LINK_RE) ?? []).map((u) => u.replace(/[.,;:!?)\]}'"।]+$/, '')))];
