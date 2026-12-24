'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Copy, Pencil, Reply, Trash } from '@/components/icons';
import { REACTIONS } from '@/lib/chat-message';

/** "hold": pressed and held, or right-clicked. "more" and "react": the ⋮ and smiley buttons. */
export type MenuMode = 'hold' | 'more' | 'react';

/** The reactions to choose from, in a pill. Mine is marked; picking it again takes it back. */
function EmojiBar({ mineEmoji, big, onPick }: { mineEmoji?: string; big?: boolean; onPick: (emoji: string) => void }) {
  return (
    <div className="flex items-center gap-0.5 rounded-full bg-white p-1 shadow-xl ring-1 ring-black/5" role="toolbar" aria-label="React">
      {REACTIONS.map((e) => (
        <button
          key={e}
          type="button"
          onClick={() => onPick(e)}
          aria-label={`React ${e}`}
          aria-pressed={mineEmoji === e}
          className={`grid place-items-center rounded-full transition hover:scale-125 active:scale-110 ${big ? 'size-11 text-[26px]' : 'size-10 text-2xl'} ${mineEmoji === e ? 'bg-primary-soft' : 'hover:bg-surface'}`}
        >
          {e}
        </button>
      ))}
    </div>
  );
}

/**
 * A message's options, as Messenger does them.
 * Phones: the message lifted above the dimmed chat, the reactions just above it and the actions in
 * a bar at the bottom. Computers: the smiley opens the reactions; ⋮ or right-click opens a menu.
 */
export function MessageMenu({ rect, mode, html, mine, mineEmoji, onClose, onReact, onReply, onEdit, onCopy, onUnsend }: {
  /** Where the message is on screen. */
  rect: DOMRect;
  mode: MenuMode;
  html?: string;
  mine: boolean;
  mineEmoji?: string;
  onClose: () => void;
  onReact: (emoji: string) => void;
  onReply: () => void;
  /** These three are offered only where they make sense. */
  onEdit?: () => void;
  onCopy?: () => void;
  onUnsend?: () => void;
}) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    const resized = () => close.current();
    window.addEventListener('keydown', esc);
    window.addEventListener('resize', resized);
    return () => {
      window.removeEventListener('keydown', esc);
      window.removeEventListener('resize', resized);
    };
  }, []);

  const items: { label: string; icon: ReactNode; run: () => void; danger?: boolean }[] = [
    { label: 'Reply', icon: <Reply size={18} />, run: onReply },
    ...(onEdit ? [{ label: 'Edit', icon: <Pencil size={18} />, run: onEdit }] : []),
    ...(onCopy ? [{ label: 'Copy', icon: <Copy size={18} />, run: onCopy }] : []),
    ...(onUnsend ? [{ label: 'Unsend', icon: <Trash size={18} />, run: onUnsend, danger: true }] : []),
  ];
  // Only presses that start here count: lifting the finger that opened the menu, which can land on
  // a button or the backdrop, must not pick or close anything. Keyboard clicks (detail 0) always do.
  const pressed = useRef<EventTarget | null>(null);
  const pick = (run: () => void) => (e?: React.MouseEvent) => {
    if (e && e.detail !== 0 && !pressed.current) return;
    onClose();
    run();
  };
  const backdrop = {
    onPointerDownCapture: (e: React.PointerEvent) => void (pressed.current = e.target),
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      if (!phone) onClose();
    },
  };
  const closeOutside = (e: React.MouseEvent) => e.target === e.currentTarget && pressed.current === e.currentTarget && onClose();
  const phone = window.innerWidth < 640 || window.matchMedia('(pointer: coarse)').matches;
  const left = (width: number) => Math.min(window.innerWidth - width - 8, Math.max(8, mine ? rect.right - width : rect.left));

  if (phone) {
    // Keep the lifted message clear of the action bar, with room above it for the reactions.
    const bar = 112;
    const top = Math.max(76, Math.min(rect.top, window.innerHeight - bar - Math.min(rect.height, 260) - 16));
    return createPortal(
      <div className="fixed inset-0 z-[55] select-none font-chat" role="dialog" aria-modal="true" aria-label="Message options" {...backdrop}>
        <div className="absolute inset-0 animate-fade-in bg-ink/40 backdrop-blur-[2px]" onClick={closeOutside} />
        {html && (
          <div
            className={`pointer-events-none absolute flex max-h-[260px] overflow-hidden *:max-w-full! ${mine ? 'justify-end' : 'justify-start'}`}
            style={{ top, left: rect.left, width: rect.width }}
            aria-hidden
            // A copy of the message as it already is on screen (React escaped its text).
            dangerouslySetInnerHTML={{ __html: html }}
          />
        )}
        <div className="absolute animate-pop" style={{ top: top - 60, left: left(6 * 46 + 6) }}>
          <EmojiBar big mineEmoji={mineEmoji} onPick={(e) => pressed.current && pick(() => onReact(e))()} />
        </div>
        <div className="absolute inset-x-0 bottom-0 animate-sheet-up rounded-t-3xl bg-white px-2 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-3 shadow-2xl" role="menu">
          <div className="flex justify-around">
            {items.map((it) => (
              <button key={it.label} type="button" role="menuitem" onClick={pick(it.run)} className={`flex min-w-[60px] flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-xs font-medium ${it.danger ? 'text-bad' : 'text-ink'}`}>
                <span className={`grid size-11 place-items-center rounded-full ${it.danger ? 'bg-bad-soft' : 'bg-surface-2'}`}>{it.icon}</span>
                {it.label}
              </button>
            ))}
          </div>
        </div>
      </div>,
      document.body,
    );
  }

  if (mode === 'react') {
    return createPortal(
      <div className="fixed inset-0 z-[55]" onClick={closeOutside} {...backdrop}>
        <div className="absolute animate-pop" style={{ top: rect.top > 64 ? rect.top - 54 : rect.bottom + 6, left: left(6 * 42 + 6) }}>
          <EmojiBar mineEmoji={mineEmoji} onPick={(e) => pick(() => onReact(e))()} />
        </div>
      </div>,
      document.body,
    );
  }

  const height = items.length * 36 + 12;
  const top = window.innerHeight - rect.bottom > height + 12 ? rect.bottom + 6 : Math.max(8, rect.top - height - 6);
  return createPortal(
    <div className="fixed inset-0 z-[55]" onClick={closeOutside} {...backdrop}>
      <div role="menu" aria-label="Message options" className="absolute w-[200px] animate-pop rounded-2xl border border-line bg-white p-1.5 shadow-xl" style={{ top, left: left(200) }}>
        {items.map((it, i) => (
          <button
            key={it.label}
            type="button"
            role="menuitem"
            autoFocus={i === 0}
            onClick={pick(it.run)}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium outline-none transition hover:bg-surface focus-visible:bg-surface ${it.danger ? 'text-bad' : 'text-ink'}`}
          >
            {it.icon}
            {it.label}
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
}
