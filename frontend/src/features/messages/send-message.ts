import type { QueryClient } from '@tanstack/react-query';
import { post, upload } from '@/lib/api';
import { addMessageToCache, setProgressInCache, upsertInThread } from '@/lib/chat-cache';
import type { Message, Person, Thread } from '@/lib/types';

/** The files of messages on their way, by client id, so a failed one can be sent again. */
const files = new Map<string, File[]>();
/** The last text on its way in each chat: the next one waits for it, so they arrive in order. */
const lastText = new Map<string, Promise<unknown>>();

const SHOWN_AS_PHOTO = /^image\/(jpeg|png|webp|gif|avif)$/;

/** A new message of mine, as the chat shows it before the server has it. */
export function draftMessage(me: Person, body: string, picked: File[], replyTo: Message['replyTo']): Message {
  const clientId = crypto.randomUUID?.() ?? fallbackId();
  if (picked.length) files.set(clientId, picked);
  return {
    id: `local-${clientId}`,
    clientId,
    body,
    isSystem: false,
    createdAt: new Date().toISOString(),
    sender: { id: me.id, username: me.username, displayName: me.displayName, avatarUrl: me.avatarUrl },
    replyTo,
    reactions: [],
    attachments: picked.map((f, i) => {
      const photo = SHOWN_AS_PHOTO.test(f.type);
      return { id: `${clientId}-${i}`, kind: photo ? 'IMAGE' : 'FILE', name: f.name, size: f.size, width: null, height: null, ...(photo ? { localUrl: URL.createObjectURL(f) } : {}) };
    }),
    pending: true,
  };
}

/**
 * Shows my message at once and sends it. If that fails it stays, marked "Not sent", and this can be
 * called again with it: the server stores one message per client id, however often it is sent.
 */
export async function sendMessage(qc: QueryClient, conversationId: string, m: Message): Promise<void> {
  const clientId = m.clientId!;
  upsertInThread(qc, conversationId, { ...m, pending: true, failed: false, progress: 0 });
  const picked = files.get(clientId);
  const fields = { ...(m.body ? { body: m.body } : {}), ...(m.replyTo ? { replyToId: m.replyTo.id } : {}), clientId };
  const path = `/conversations/${conversationId}/messages`;
  let request: Promise<Message>;
  if (picked) {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    for (const f of picked) form.append('files', f);
    let shown = 0;
    request = upload<Message>(path, form, (percent) => {
      // Every few percent is enough for the bar.
      if (percent - shown < 4 && percent < 100) return;
      shown = percent;
      setProgressInCache(qc, conversationId, clientId, percent);
    });
  } else {
    request = (lastText.get(conversationId) ?? Promise.resolve()).catch(() => undefined).then(() => post<Message>(path, fields));
    lastText.set(conversationId, request);
  }
  try {
    const saved = await request;
    files.delete(clientId);
    addMessageToCache(qc, conversationId, saved, m.sender?.id);
  } catch (e) {
    // The answer got lost, but the message had arrived: the socket already brought it.
    const arrived = qc.getQueryData<Thread>(['thread', conversationId])?.messages.some((x) => x.clientId === clientId && !x.pending);
    if (arrived) return;
    upsertInThread(qc, conversationId, { ...m, pending: false, failed: true });
    throw e;
  }
}

export const forgetFiles = (m: Message) => void files.delete(m.clientId ?? '');

/** randomUUID exists only on https and localhost; a phone opening the site by IP address needs this. */
function fallbackId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
