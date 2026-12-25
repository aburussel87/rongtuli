'use client';
import Link from 'next/link';
import { ArrowLeft, Images } from '@/components/icons';
import { Avatar } from '@/components/ui';
import type { Thread, ThreadPerson } from '@/lib/types';
import { PresenceDot, PresenceText } from './presence';

/** Who I'm talking to, whether they're active or typing, and what was shared. */
export function ThreadHeader({ person, typing, commission, backHref, onLibrary }: {
  person: ThreadPerson | undefined;
  typing: boolean;
  /** Only where the chat isn't already on the commission's page. */
  commission?: Thread['commission'];
  /** Phones: back to the list of chats. */
  backHref?: string;
  onLibrary: () => void;
}) {
  return (
    <header className="flex shrink-0 items-center gap-2 border-b border-line bg-surface px-2 py-2.5 pt-[max(env(safe-area-inset-top),0.625rem)] sm:px-4">
      {backHref && (
        <Link href={backHref} className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-surface-2 md:hidden" aria-label="Back to chats">
          <ArrowLeft />
        </Link>
      )}
      {person ? (
        <Link href={`/@${person.username}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl">
          <span className="relative shrink-0">
            <Avatar name={person.displayName} username={person.username} url={person.avatarUrl} size={40} />
            <PresenceDot userId={person.id} />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold leading-tight">{person.displayName}</span>
            {typing ? <span className="truncate text-xs text-primary">{person.displayName.split(' ')[0]} is typing…</span> : <PresenceText userId={person.id} />}
          </span>
        </Link>
      ) : (
        <span className="min-h-10 flex-1" />
      )}
      {commission && (
        <Link href={`/commissions/${commission.id}`} className="btn btn-soft btn-sm shrink-0" aria-label={`View commission #${commission.number}`}>
          <span className="max-sm:hidden">View commission</span>
          <span className="sm:hidden">#{commission.number}</span>
        </Link>
      )}
      <button type="button" className="grid size-10 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-surface-2" onClick={onLibrary} aria-label="Media, files and links" title="Media, files and links">
        <Images />
      </button>
    </header>
  );
}
