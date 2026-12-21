'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { initials } from '@/lib/format';
import { Close } from './icons';

const AVATAR_COLOURS = ['#5146d9', '#13705f', '#d2551f', '#1f3a55', '#a3214a', '#7b5a12', '#6a3fb3', '#1f6f97'];

export function Avatar({
  name,
  username,
  url,
  size = 40,
  ring = false,
}: {
  name: string;
  username?: string;
  url?: string | null;
  size?: number;
  ring?: boolean;
}) {
  const key = username ?? name;
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const colour = AVATAR_COLOURS[h % AVATAR_COLOURS.length];
  const style = { width: size, height: size, fontSize: Math.max(11, size * 0.36) };
  const ringCls = ring ? 'ring-[3px] ring-surface outline-2 outline-primary/70' : '';
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" style={style} className={`shrink-0 rounded-full object-cover ${ringCls}`} />;
  }
  return (
    <span
      aria-hidden
      style={{ ...style, background: `radial-gradient(circle at 30% 25%, ${colour}cc, ${colour})` }}
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold text-white ${ringCls}`}
    >
      {initials(name)}
    </span>
  );
}

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block h-5 w-5 animate-spin rounded-full border-2 border-primary/25 border-t-primary ${className}`}
    />
  );
}

export function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <Spinner className="h-8 w-8" />
    </div>
  );
}

export function Empty({ title, body, action }: { title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-3 h-14 w-14 rounded-2xl bg-linear-to-br from-primary-soft to-surface-2" />
      <p className="text-lg font-bold">{title}</p>
      {body && <p className="mt-1 max-w-md text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : String(error);
  return (
    <p role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
      {message}
    </p>
  );
}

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
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.querySelector<HTMLElement>('input,textarea,select,button')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open || !mounted) return null;
  // Rendered into <body>: a dialog opened from inside the blurred header would otherwise be boxed into it.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`card max-h-[92vh] w-full overflow-y-auto rounded-b-none p-5 sm:rounded-b-[var(--radius-card)] sm:p-6 ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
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

const TONES: Record<string, string> = {
  good: 'bg-good-soft text-good',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-bad-soft text-bad',
  info: 'bg-primary-soft text-primary',
  muted: 'bg-surface-2 text-muted',
  dark: 'bg-ink text-white',
};
export function Pill({ tone = 'muted', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <span className={`pill ${TONES[tone]}`}>{children}</span>;
}

export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex text-[#e2a314]" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 20 20" fill={i <= Math.round(rating) ? 'currentColor' : '#d8d3f0'}>
          <path d="M10 1.5 12.6 7l6 .6-4.5 4 1.3 5.9L10 14.6 4.6 17.5 5.9 11.6 1.4 7.6l6-.6L10 1.5Z" />
        </svg>
      ))}
    </span>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="link mb-4 inline-block text-sm">
      ← {children}
    </Link>
  );
}

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  action,
}: {
  tabs: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5">
      {/* Phones: a dropdown plus the page's main action on the same row. */}
      <div className="flex items-center gap-2 sm:hidden">
        <select className="field min-w-0 flex-1" value={value} onChange={(e) => onChange(e.target.value as T)} aria-label="Section">
          {tabs.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
              {t.count !== undefined ? ` (${t.count})` : ''}
            </option>
          ))}
        </select>
        {action}
      </div>
      <div className="hidden flex-wrap items-center gap-x-1 gap-y-1 border-b border-line sm:flex">
        {tabs.map((t) => (
          <button
            key={t.value}
            onClick={() => onChange(t.value)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              t.value === value ? 'border-primary text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {t.label}
            {t.count !== undefined && <span className="ml-1.5 text-xs text-muted">{t.count}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="card min-w-0 p-5">
      <p className="truncate text-[13px] text-muted">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{value}</p>
    </div>
  );
}

export function RatingPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          onClick={() => onChange(n)}
          className={`text-3xl leading-none transition ${n <= value ? 'text-[#e2a314]' : 'text-line'}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}
