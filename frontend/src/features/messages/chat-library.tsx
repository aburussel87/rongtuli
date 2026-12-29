'use client';
import { Skeleton } from '@/components/skeleton';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Bubble, Download, FileIcon, LinkIcon } from '@/components/icons';
import { ErrorBox, Modal, SectionLoader } from '@/components/ui';
import { fetchLibrary } from '@/lib/chat';
import { attachmentUrl, fileSize } from '@/lib/chat-message';
import type { LibraryItem, LibraryKind } from '@/lib/types';
import { PhotoViewer } from './photo-viewer';

const TABS: { kind: LibraryKind; label: string; empty: string }[] = [
  { kind: 'media', label: 'Media', empty: 'Photos sent in this chat show up here.' },
  { kind: 'files', label: 'Files', empty: 'Files sent in this chat show up here.' },
  { kind: 'links', label: 'Links', empty: 'Links sent in this chat show up here.' },
];
const dateLabel = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const monthLabel = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const senderOf = (it: LibraryItem) => it.sender?.displayName ?? 'Deleted account';
const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

/** Messenger-style "Media, files & links": everything shared in a chat, newest first. */
export function ChatLibrary({ conversationId, onClose, onJump }: { conversationId: string; onClose: () => void; onJump: (messageId: string) => void }) {
  const [kind, setKind] = useState<LibraryKind>('media');
  const tab = TABS.find((t) => t.kind === kind)!;
  const jump = (id: string) => {
    onClose();
    onJump(id);
  };
  const q = useInfiniteQuery({
    queryKey: ['library', conversationId, kind],
    queryFn: ({ pageParam }) => fetchLibrary(conversationId, kind, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    staleTime: 60_000,
  });
  const items = useMemo(() => q.data?.pages.flatMap((p) => p.items) ?? [], [q.data]);

  // The next page loads as the end of the list comes into view.
  const end = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetching, fetchNextPage, isError } = q;
  useEffect(() => {
    if (!end.current || !hasNextPage || isFetching || isError) return;
    const seen = new IntersectionObserver(([e]) => e.isIntersecting && void fetchNextPage(), { rootMargin: '200px' });
    seen.observe(end.current);
    return () => seen.disconnect();
  }, [hasNextPage, isFetching, fetchNextPage, isError]);

  return (
    <Modal open onClose={onClose} title="Media, files & links">
      <div className="-mx-5 mb-4 flex border-b border-line px-4 sm:-mx-6" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.kind}
            type="button"
            role="tab"
            aria-selected={kind === t.kind}
            onClick={() => setKind(t.kind)}
            className={`-mb-px flex-1 border-b-2 px-2 pb-3 pt-1 text-sm font-semibold transition ${kind === t.kind ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="min-h-[40vh] font-chat">
        <ErrorBox error={q.error} />
        {q.isLoading ? (
          <Skeleton of="lines" />
        ) : !items.length && !q.isError ? (
          <p className="py-16 text-center text-sm text-muted">{tab.empty}</p>
        ) : kind === 'media' ? (
          <MediaGrid conversationId={conversationId} items={items} onJump={jump} />
        ) : (
          <ul className="-mx-2">
            {items.map((it, i) =>
              it.file ? (
                <Row
                  key={it.file.id}
                  icon={<FileIcon />}
                  href={attachmentUrl(conversationId, it.file.id)}
                  download={it.file.name}
                  title={it.file.name}
                  about={`${fileSize(it.file.size)} · ${senderOf(it)} · ${dateLabel(it.createdAt)}`}
                  onJump={() => jump(it.messageId)}
                />
              ) : (
                <Row key={`${it.messageId}-${i}`} icon={<LinkIcon />} href={it.url!} title={hostOf(it.url!)} detail={it.url} about={`${senderOf(it)} · ${dateLabel(it.createdAt)}`} onJump={() => jump(it.messageId)} />
              ),
            )}
          </ul>
        )}
        <div ref={end}>{q.isFetchingNextPage && <SectionLoader />}</div>
      </div>
    </Modal>
  );
}

function Row({ icon, href, download, title, detail, about, onJump }: { icon: ReactNode; href: string; download?: string; title: string; detail?: string; about: string; onJump: () => void }) {
  const target = download ? { download } : { target: '_blank', rel: 'noopener noreferrer' };
  const button = 'grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-line hover:text-ink';
  return (
    <li className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-2">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">{icon}</span>
      <a href={href} {...target} className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        {detail && <span className="block truncate text-xs text-primary">{detail}</span>}
        <span className="block truncate text-[11px] text-muted">{about}</span>
      </a>
      <button type="button" onClick={onJump} className={button} aria-label="Show in chat" title="Show in chat">
        <Bubble size={17} />
      </button>
      {download && (
        <a href={href} download={download} className={`${button} max-sm:hidden`} aria-label={`Download ${download}`} title="Download">
          <Download size={17} />
        </a>
      )}
    </li>
  );
}

function MediaGrid({ conversationId, items, onJump }: { conversationId: string; items: LibraryItem[]; onJump: (id: string) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const months: { label: string; start: number; items: LibraryItem[] }[] = [];
  items.forEach((it, i) => {
    const label = monthLabel(it.createdAt);
    if (months.at(-1)?.label !== label) months.push({ label, start: i, items: [] });
    months.at(-1)!.items.push(it);
  });
  return (
    <>
      {months.map((m) => (
        <section key={m.label} className="mb-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{m.label}</h3>
          <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
            {m.items.map((it, j) => (
              <button key={it.file!.id} type="button" onClick={() => setOpen(m.start + j)} className="aspect-square overflow-hidden rounded-md bg-surface-2" aria-label={`Open photo ${it.file!.name}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={attachmentUrl(conversationId, it.file!.id)} alt={it.file!.name} loading="lazy" className="size-full object-cover transition hover:scale-105" />
              </button>
            ))}
          </div>
        </section>
      ))}
      {open !== null && (
        <PhotoViewer
          conversationId={conversationId}
          photos={items.map((it) => ({ photo: it.file!, caption: `${senderOf(it)} · ${dateLabel(it.createdAt)}`, messageId: it.messageId }))}
          index={open}
          onClose={() => setOpen(null)}
          onJump={onJump}
        />
      )}
    </>
  );
}
