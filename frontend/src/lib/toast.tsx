'use client';
import Link from 'next/link';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

interface Toast {
  id: number;
  text: string;
  link?: string;
  tone: 'info' | 'good' | 'bad';
}

const ToastCtx = createContext<(text: string, opts?: { link?: string; tone?: Toast['tone'] }) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, opts: { link?: string; tone?: Toast['tone'] } = {}) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, text, link: opts.link, tone: opts.tone ?? 'info' }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:right-6 sm:left-auto"
      >
        {toasts.map((t) => {
          const tone =
            t.tone === 'good' ? 'bg-good text-white' : t.tone === 'bad' ? 'bg-bad text-white' : 'bg-ink text-white';
          const body = <span className="block text-sm font-medium leading-snug">{t.text}</span>;
          return (
            <div key={t.id} className={`toast-in pointer-events-auto w-full max-w-sm rounded-2xl px-4 py-3 shadow-xl ${tone}`}>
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
        })}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
