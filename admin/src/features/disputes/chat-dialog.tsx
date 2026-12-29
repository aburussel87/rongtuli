'use client';
import { Skeleton } from '@/components/skeleton';
import { useInfiniteQuery } from '@tanstack/react-query';
import { FileIcon } from '@/components/icons';
import { Avatar, Busy, ErrorBox, Modal } from '@/components/ui';
import { get, qs } from '@/lib/api';
import { dateTime } from '@/lib/format';
import type { Person } from '@/lib/types';

interface Message {
  id: string;
  body: string;
  isSystem: boolean;
  deleted: boolean;
  createdAt: string;
  sender: (Person & { avatarUrl: string | null }) | null;
  attachments: { id: string; name: string }[];
}
interface Page {
  messages: Message[];
  hasMore: boolean;
}

/** What the two sides wrote to each other. Reading it leaves no trace for them. */
export function ChatDialog({ conversationId, onClose }: { conversationId: string; onClose: () => void }) {
  const q = useInfiniteQuery({
    queryKey: ['case-chat', conversationId],
    initialPageParam: '',
    queryFn: ({ pageParam }) => get<Page>(`/conversations/${conversationId}${qs({ before: pageParam })}`),
    getNextPageParam: (page) => (page.hasMore ? page.messages[0]?.createdAt : undefined),
  });
  const messages = q.data?.pages.toReversed().flatMap((p) => p.messages) ?? [];
  return (
    <Modal open onClose={onClose} title="Their chat" wide>
      <ErrorBox error={q.error} />
      {q.isLoading && <Skeleton of="bubbles" />}
      {q.hasNextPage && (
        <button className="btn btn-soft btn-sm mx-auto mb-4 flex" disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
          <Busy on={q.isFetchingNextPage}>Earlier messages</Busy>
        </button>
      )}
      {q.data && !messages.length && <p className="text-sm text-muted">They haven’t written to each other.</p>}
      <ol className="space-y-4 font-chat text-sm">
        {messages.map((m) =>
          m.isSystem ? (
            <li key={m.id} className="text-center text-xs text-muted">
              {m.body}
            </li>
          ) : (
            <li key={m.id} className="flex gap-2.5">
              <Avatar name={m.sender?.displayName ?? '?'} username={m.sender?.username} url={m.sender?.avatarUrl} size={32} />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted">
                  <b className="text-ink">{m.sender?.displayName ?? 'Deleted account'}</b> · {dateTime(m.createdAt)}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap break-words">{m.deleted ? <i className="text-muted">Unsent</i> : m.body}</p>
                {m.attachments.map((a) => (
                  <a key={a.id} href={`/api/conversations/${conversationId}/attachments/${a.id}`} target="_blank" rel="noreferrer" className="chip mt-1.5 mr-1.5 max-w-full gap-2">
                    <FileIcon size={16} className="shrink-0" /> <span className="truncate">{a.name}</span>
                  </a>
                ))}
              </div>
            </li>
          ),
        )}
      </ol>
    </Modal>
  );
}
