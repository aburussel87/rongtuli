import type { Message, MessageAttachment, ThreadPerson } from './types';

/** The API accepts only these (and 😡, from an earlier set). */
export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
/** How long after sending a message its text can still be changed. The API has the same limit. */
const EDIT_WINDOW_MS = 15 * 60_000;
export const UNSENT = 'Message unsent';
export const MAX_FILES = 5;
export const MAX_FILE_MB = 15;

/** The text, or "Sent 2 photos" when there is none. Worded like the API does for the inbox. */
export function messagePreview(m: Pick<Message, 'body' | 'attachments' | 'deleted'>): string {
  if (m.deleted) return UNSENT;
  const files = m.attachments ?? [];
  if (m.body || !files.length) return m.body;
  if (files.every((f) => f.kind === 'IMAGE')) return files.length === 1 ? 'Sent a photo' : `Sent ${files.length} photos`;
  return files.length === 1 ? `Sent a file: ${files[0].name}` : `Sent ${files.length} files`;
}

export const attachmentUrl = (conversationId: string, id: string) => `/api/conversations/${conversationId}/attachments/${id}`;

/** Where a photo is shown from: this device while it's being sent, the API afterwards. */
export const photoSrc = (conversationId: string, a: MessageAttachment) => a.localUrl ?? attachmentUrl(conversationId, a.id);

/** I can still change this message's text. */
export const canEdit = (m: Message, myId: string | undefined) =>
  m.sender?.id === myId && !m.isSystem && !m.deleted && !m.pending && !m.failed && !!m.body && Date.now() - new Date(m.createdAt).getTime() < EDIT_WINDOW_MS;

export type Tick = 'pending' | 'failed' | 'sent' | 'delivered' | 'seen';

/** How far my message got: sent, delivered to them, or seen by them. */
export function tickOf(m: Pick<Message, 'createdAt' | 'pending' | 'failed'>, others: ThreadPerson[]): Tick {
  if (m.failed) return 'failed';
  if (m.pending) return 'pending';
  const past = (at?: string | null) => !!at && at >= m.createdAt;
  if (others.length && others.every((p) => past(p.lastReadAt))) return 'seen';
  if (others.length && others.every((p) => past(p.lastDeliveredAt) || past(p.lastReadAt))) return 'delivered';
  return 'sent';
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
