import type { Message } from './types';

/** Like Messenger's six. The API accepts only these. */
export const REACTIONS = ['❤️', '😂', '😮', '😢', '😡', '👍'];
export const MAX_FILES = 5;
export const MAX_FILE_MB = 15;

/** The text, or "Sent 2 photos" when there is none. Worded like the API does for the inbox. */
export function messagePreview(m: Pick<Message, 'body' | 'attachments' | 'deleted'>): string {
  if (m.deleted) return 'Message deleted';
  const files = m.attachments ?? [];
  if (m.body || !files.length) return m.body;
  if (files.every((f) => f.kind === 'IMAGE')) return files.length === 1 ? 'Sent a photo' : `Sent ${files.length} photos`;
  return files.length === 1 ? `Sent a file: ${files[0].name}` : `Sent ${files.length} files`;
}

export const attachmentUrl = (conversationId: string, id: string) => `/api/conversations/${conversationId}/attachments/${id}`;

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
