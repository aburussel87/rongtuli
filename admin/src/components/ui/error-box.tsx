/* Copied from frontend/src/components/ui/error-box.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : String(error);
  return (
    <p role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
      {message}
    </p>
  );
}
