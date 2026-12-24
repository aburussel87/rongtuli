'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bubble, ChevronLeft, ChevronRight, Close, Download } from '@/components/icons';
import { attachmentUrl, photoSrc } from '@/lib/chat-message';
import type { MessageAttachment } from '@/lib/types';

export interface ViewerPhoto {
  photo: MessageAttachment;
  caption?: string;
  messageId?: string;
}

/** Photos on the whole screen. Arrow keys, the side buttons or a swipe move between them. */
export function PhotoViewer({ conversationId, photos, index, onClose, onJump }: {
  conversationId: string;
  photos: ViewerPhoto[];
  index: number;
  onClose: () => void;
  onJump?: (messageId: string) => void;
}) {
  const [i, setI] = useState(index);
  const last = photos.length - 1;
  const cur = photos[Math.min(i, last)];
  const move = (by: number) => setI((n) => Math.max(0, Math.min(last, n + by)));
  const touch = useRef<number | null>(null);
  const keys = useRef({ move, onClose });
  keys.current = { move, onClose };
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeButton.current?.focus();
    // Before anything else on the page: a dialog underneath must not close as well.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') keys.current.onClose();
      else if (e.key === 'ArrowRight') keys.current.move(1);
      else if (e.key === 'ArrowLeft') keys.current.move(-1);
      else return;
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  if (!cur) return null;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const button = 'grid size-10 place-items-center rounded-full text-white hover:bg-white/10';
  const side = 'absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-0';
  // One still being sent has a local id, longer than a real one.
  const saved = cur.photo.id.length === 36;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo"
      className="fixed inset-0 z-[58] flex flex-col bg-slate-950/95"
      onClick={onClose}
      onTouchStart={(e) => (touch.current = e.touches.length === 1 ? e.touches[0].clientX : null)}
      onTouchEnd={(e) => {
        const from = touch.current;
        touch.current = null;
        const dx = from === null ? 0 : e.changedTouches[0].clientX - from;
        if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1);
      }}
    >
      <div className="flex items-center gap-1 p-3 pt-[max(env(safe-area-inset-top),0.75rem)] text-white" onClick={stop}>
        <div className="min-w-0 flex-1 px-1">
          {cur.caption && <p className="truncate text-sm">{cur.caption}</p>}
          {last > 0 && (
            <p className="text-xs text-white/60">
              {i + 1} / {photos.length}
            </p>
          )}
        </div>
        {onJump && cur.messageId && (
          <button
            type="button"
            className={button}
            aria-label="Show in chat"
            title="Show in chat"
            onClick={() => {
              onClose();
              onJump(cur.messageId!);
            }}
          >
            <Bubble />
          </button>
        )}
        {saved && (
          <a href={attachmentUrl(conversationId, cur.photo.id)} download={cur.photo.name} className={button} aria-label="Download" title="Download">
            <Download />
          </a>
        )}
        <button ref={closeButton} type="button" className={button} onClick={onClose} aria-label="Close">
          <Close />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={cur.photo.id} src={photoSrc(conversationId, cur.photo)} alt={cur.photo.name} className="max-h-full max-w-full rounded-lg object-contain" onClick={stop} />
        {last > 0 && (
          <div onClick={stop}>
            <button type="button" className={`${side} left-3`} disabled={i === 0} onClick={() => move(-1)} aria-label="Previous photo">
              <ChevronLeft size={24} />
            </button>
            <button type="button" className={`${side} right-3`} disabled={i === last} onClick={() => move(1)} aria-label="Next photo">
              <ChevronRight size={24} />
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
