'use client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { get, qs } from '@/lib/api';
import { humanize, tone } from '@/lib/format';
import { Busy, ErrorBox, Field, Modal } from './ui';

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export function PageHeader({ title, sub, action }: { title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="h1">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export const StatusPill = ({ status, label }: { status: string; label?: string }) => <span className={`pill ${tone(status)}`}>{label ?? humanize(status)}</span>;

/** Paged list with filters held in state; search is debounced. */
export function useList<T>(key: string, path: string, filters: Record<string, string | undefined>) {
  const [page, setPage] = useState(1);
  const sig = JSON.stringify(filters);
  useEffect(() => setPage(1), [sig]);
  const q = useQuery({
    queryKey: [key, path, sig, page],
    queryFn: () => get<Paginated<T>>(`${path}${qs({ ...filters, page, limit: 25 })}`),
    placeholderData: keepPreviousData,
  });
  return { ...q, page, setPage };
}

export function useDebounced(value: string, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value.trim()), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function Filters({ children }: { children: ReactNode }) {
  return <div className="mb-4 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">{children}</div>;
}

export function Select({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: [string, string][]; label: string }) {
  return (
    <select className="field sm:w-auto" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}

export function Pager({ page, totalPages, total, setPage }: { page: number; totalPages: number; total: number; setPage: (n: number) => void }) {
  if (totalPages <= 1) return <p className="mt-4 text-center text-xs text-muted">{total} total</p>;
  return (
    <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-sm">
      <button className="btn btn-soft btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
        Previous
      </button>
      <span className="text-muted">
        Page {page} of {totalPages} · {total} total
      </span>
      <button className="btn btn-soft btn-sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
        Next
      </button>
    </div>
  );
}

export function TableCard({ children, empty }: { children: ReactNode; empty?: boolean }) {
  if (empty) return <div className="card px-6 py-12 text-center text-sm text-muted">Nothing matches these filters.</div>;
  return (
    <div className="card stack-wrap p-2 sm:p-4">
      <table className="tbl stack">{children}</table>
    </div>
  );
}

/**
 * Every staff action asks for a short note. It is stored with the action, shown to the member
 * where relevant, and appears in the audit log.
 */
export function NoteDialog({
  open,
  title,
  body,
  confirm,
  danger,
  pending,
  error,
  extra,
  onClose,
  onConfirm,
  minLength = 3,
}: {
  open: boolean;
  title: string;
  body?: ReactNode;
  confirm: string;
  danger?: boolean;
  pending?: boolean;
  error?: unknown;
  extra?: ReactNode;
  onClose: () => void;
  onConfirm: (note: string) => void;
  minLength?: number;
}) {
  const [note, setNote] = useState('');
  useEffect(() => {
    if (open) setNote('');
  }, [open]);
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(note.trim());
        }}
      >
        {body && <div className="text-sm text-ink-2">{body}</div>}
        {extra}
        <Field label="Note (kept in the audit log)">
          <textarea className="field" rows={3} required minLength={minLength} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} disabled={pending}>
            <Busy on={pending}>
              {confirm}
            </Busy>
          </button>
        </div>
      </form>
    </Modal>
  );
}
