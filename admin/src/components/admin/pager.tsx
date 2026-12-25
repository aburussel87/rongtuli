'use client';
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
