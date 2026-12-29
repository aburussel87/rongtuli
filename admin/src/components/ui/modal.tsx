/* Copied from frontend/src/components/ui/modal.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Close } from '@/components/icons';

/** Open dialogs, topmost last: Escape closes only the top one. */
const stack: symbol[] = [];

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** `page`: room for a whole page. */
  wide?: boolean | 'page';
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  // Callers pass a new onClose on every render. Reading it through a ref keeps the effect below from
  // re-running (and moving focus to the first control) after each keystroke in a dialog's form.
  const latestOnClose = useRef(onClose);
  useEffect(() => {
    latestOnClose.current = onClose;
  });
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const self = Symbol();
    stack.push(self);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && stack.at(-1) === self && latestOnClose.current();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.querySelector<HTMLElement>('input,textarea,select,button')?.focus();
    return () => {
      // After this key press has reached every dialog, or the one below would close as well.
      setTimeout(() => stack.splice(stack.indexOf(self), 1));
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);
  if (!open || !mounted) return null;
  // Rendered into <body>: a dialog opened from inside the blurred header would otherwise be boxed into it.
  return createPortal(
    <div className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`card animate-sheet-up sm:animate-[rise_0.25s_ease-out] max-h-[92vh] w-full overflow-y-auto rounded-b-none p-5 sm:rounded-b-[var(--radius-card)] sm:p-6 ${wide === 'page' ? 'sm:max-w-6xl' : wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="h2">{title}</h2>
          <button onClick={onClose} className="-m-2 rounded-full p-2 text-muted hover:bg-surface-2" aria-label="Close">
            <Close />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
