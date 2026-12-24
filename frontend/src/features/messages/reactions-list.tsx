'use client';
import { useState, type ReactNode } from 'react';
import { Avatar, Modal } from '@/components/ui';
import type { Message, ThreadPerson } from '@/lib/types';

/** Who reacted with what. Tapping my own takes it back. */
export function ReactionsList({ m, people, myId, onClose, onRemove }: { m: Message; people: ThreadPerson[]; myId: string | undefined; onClose: () => void; onRemove: () => void }) {
  const [only, setOnly] = useState<string | null>(null);
  const all = m.reactions ?? [];
  const emojis = [...new Set(all.map((r) => r.emoji))];
  // Mine first, like Messenger.
  const rows = all.filter((r) => !only || r.emoji === only).sort((a, b) => Number(b.userId === myId) - Number(a.userId === myId));
  const tab = (key: string | null, label: ReactNode) => (
    <button key={key ?? 'all'} type="button" aria-pressed={only === key} onClick={() => setOnly(key)} className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${only === key ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-surface-2'}`}>
      {label}
    </button>
  );
  return (
    <Modal open onClose={onClose} title="Reactions">
      <div className="mb-3 flex flex-wrap gap-1 border-b border-line pb-3">
        {tab(null, `All ${all.length}`)}
        {emojis.map((e) => tab(e, `${e} ${all.filter((r) => r.emoji === e).length}`))}
      </div>
      <ul className="-mx-2 max-h-80 overflow-y-auto">
        {rows.map((r) => {
          const mine = r.userId === myId;
          const who = people.find((p) => p.id === r.userId);
          return (
            <li key={r.userId}>
              <button
                type="button"
                disabled={!mine}
                onClick={() => {
                  onRemove();
                  if (all.length <= 1) onClose();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition enabled:hover:bg-surface-2"
              >
                <Avatar name={who?.displayName ?? '?'} username={who?.username} url={who?.avatarUrl} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{mine ? 'You' : (who?.displayName ?? 'Deleted account')}</span>
                  {mine && <span className="block text-xs text-muted">Tap to remove</span>}
                </span>
                <span className="text-xl">{r.emoji}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
