/* Copied from frontend/src/lib/toast.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import Link from 'next/link';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { Close } from '@/components/icons';

/** The sender of a chat message, shown as a message-style pop-up. */
export interface ToastSender {
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

interface ToastOpts {
  link?: string;
  tone?: 'info' | 'good' | 'bad';
  from?: ToastSender;
}

interface Toast extends ToastOpts {
  id: number;
  text: string;
  tone: 'info' | 'good' | 'bad';
}

const ToastCtx = createContext<(text: string, opts?: ToastOpts) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (text: string, opts: ToastOpts = {}) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t.slice(-3), { id, text, link: opts.link, from: opts.from, tone: opts.tone ?? 'info' }]);
      // Messages stay a little longer: there's a name and a preview to read.
      setTimeout(() => dismiss(id), opts.from || opts.tone === 'bad' ? 7000 : 5000);
    },
    [dismiss],
  );
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:right-6 sm:left-auto"
      >
        {toasts.map((t) => (t.from ? <MessageToast key={t.id} toast={t} from={t.from} onClose={() => dismiss(t.id)} /> : <PlainToast key={t.id} toast={t} />))}
      </div>
    </ToastCtx.Provider>
  );
}

function PlainToast({ toast: t }: { toast: Toast }) {
  const tone = t.tone === 'good' ? 'bg-good text-white' : t.tone === 'bad' ? 'bg-bad text-white' : 'bg-ink text-white';
  const body = <span className="block text-sm font-medium leading-snug">{t.text}</span>;
  return (
    <div className={`toast-in pointer-events-auto w-full max-w-sm rounded-2xl px-4 py-3 shadow-xl ${tone}`}>
      {t.link ? (
        <Link href={t.link} className="block">
          {body}
          <span className="mt-0.5 block text-xs opacity-80">Open →</span>
        </Link>
      ) : (
        body
      )}
    </div>
  );
}

/** A new chat message: sender's photo, name and the start of the message. Tap to open the chat. */
function MessageToast({ toast: t, from, onClose }: { toast: Toast; from: ToastSender; onClose: () => void }) {
  const content = (
    <>
      <Avatar name={from.displayName} username={from.username} url={from.avatarUrl} size={44} />
      <span className="min-w-0 flex-1 pr-6">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-sm font-bold text-ink">{from.displayName}</span>
          <span className="shrink-0 text-xs text-muted">now</span>
        </span>
        <span className="mt-0.5 line-clamp-2 block text-sm leading-snug text-ink-2">{t.text}</span>
      </span>
    </>
  );
  return (
    <div
      role="status"
      className="toast-in pointer-events-auto relative w-full max-w-sm rounded-2xl border border-line bg-surface shadow-xl shadow-primary/10"
    >
      {t.link ? (
        <Link href={t.link} onClick={onClose} className="flex items-center gap-3 rounded-2xl p-3 hover:bg-surface" aria-label={`New message from ${from.displayName}. Open chat`}>
          {content}
        </Link>
      ) : (
        <div className="flex items-center gap-3 p-3">{content}</div>
      )}
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss"
        className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
      >
        <Close className="h-4 w-4" />
      </button>
    </div>
  );
}

export const useToast = () => useContext(ToastCtx);
