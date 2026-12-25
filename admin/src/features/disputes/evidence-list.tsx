/* Copied from frontend/src/features/disputes/evidence-list.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import { FileIcon } from '@/components/icons';
import { timeAgo } from '@/lib/format';
import type { Dispute } from './types';

/** What each side has shown so far, oldest first. */
export function EvidenceList({ evidence, myId }: { evidence: Dispute['evidence']; myId?: string }) {
  if (!evidence.length) return <p className="text-sm text-muted">Nothing added yet.</p>;
  return (
    <ol className="space-y-5">
      {evidence.map((e) => (
        <li key={e.id} className="border-l-2 border-line pl-4 text-sm">
          <p className="text-xs text-muted">
            <b className="text-ink">{e.author?.id === myId ? 'You' : (e.author?.displayName ?? 'A member')}</b> · {timeAgo(e.createdAt)}
          </p>
          {e.body && <p className="mt-1 whitespace-pre-wrap break-words">{e.body}</p>}
          {e.files.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {e.files.map((f) =>
                f.kind === 'IMAGE' ? (
                  <a key={f.id} href={f.url} target="_blank" rel="noreferrer" className="size-20 overflow-hidden rounded-xl bg-surface-2">
                    {/* Private to the case, so not through the image optimiser. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={f.url} alt={f.name} loading="lazy" className="h-full w-full object-cover" />
                  </a>
                ) : (
                  <a key={f.id} href={f.url} target="_blank" rel="noreferrer" className="chip max-w-full gap-2">
                    <FileIcon size={16} className="shrink-0" /> <span className="truncate">{f.name}</span>
                  </a>
                ),
              )}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
