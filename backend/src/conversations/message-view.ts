import type { Prisma } from '@prisma/client';
import { truncate } from '../common/utils/string';

/** One reaction per person per message. The site offers the first six; 😡 is from an earlier set. */
export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '😡'] as const;

export const personSelect = { select: { id: true, username: true, displayName: true, avatarUrl: true } } as const;

const attachmentSelect = {
  orderBy: { position: 'asc' },
  select: { id: true, kind: true, name: true, size: true, width: true, height: true },
} as const;

/** Enough of a message to say what it is in one line. */
export const previewSelect = { body: true, deletedAt: true, attachments: { select: { kind: true, name: true } } } as const;

export const messageSelect = {
  id: true,
  body: true,
  isSystem: true,
  createdAt: true,
  deletedAt: true,
  editedAt: true,
  clientId: true,
  sender: personSelect,
  replyTo: { select: { id: true, sender: { select: { id: true, displayName: true } }, ...previewSelect } },
  reactions: { orderBy: { createdAt: 'asc' }, select: { userId: true, emoji: true } },
  attachments: attachmentSelect,
  ownershipRequest: { select: { id: true } },
} satisfies Prisma.MessageSelect;

type Row = Prisma.MessageGetPayload<{ select: typeof messageSelect }>;

/** What the browser gets. File locations stay on the server: files are fetched by attachment id. */
export function toMessage({ replyTo, deletedAt, ownershipRequest, ...m }: Row) {
  return {
    ...m,
    deleted: !!deletedAt,
    /** "I'd like to own this": the card is loaded by itself, so it is always up to date. */
    requestId: deletedAt ? null : (ownershipRequest?.id ?? null),
    ...(deletedAt ? { body: '', attachments: [], reactions: [] } : {}),
    replyTo: replyTo && { id: replyTo.id, sender: replyTo.sender, preview: truncate(previewText(replyTo), 140) },
  };
}
export type MessageView = ReturnType<typeof toMessage>;

/** The text, or "Sent 2 photos" when there is none, or that it was deleted: for the inbox, replies, pop-ups and pushes. */
export function previewText(m: { body: string; deletedAt: Date | null; attachments: { kind: 'IMAGE' | 'FILE'; name: string }[] }): string {
  if (m.deletedAt) return 'Message unsent';
  if (m.body || !m.attachments.length) return m.body;
  const n = m.attachments.length;
  if (m.attachments.every((a) => a.kind === 'IMAGE')) return n === 1 ? 'Sent a photo' : `Sent ${n} photos`;
  return n === 1 ? `Sent a file: ${m.attachments[0].name}` : `Sent ${n} files`;
}
