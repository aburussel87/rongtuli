/* Copied from frontend/src/components/ui/pagination.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
/** Previous / Next under a paged table. Renders nothing when there is only one page. */
export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-5 flex items-center justify-center gap-3 text-sm">
      <button className="btn btn-soft btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span className="text-muted">
        Page {page} of {totalPages}
      </span>
      <button className="btn btn-soft btn-sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </div>
  );
}
