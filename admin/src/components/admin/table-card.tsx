import type { ReactNode } from 'react';

export const NothingHere = () => <div className="card px-6 py-12 text-center text-sm text-muted">Nothing here.</div>;

export function TableCard({ children, empty }: { children: ReactNode; empty?: boolean }) {
  if (empty) return <NothingHere />;
  return (
    <div className="card stack-wrap p-2 sm:p-4">
      <table className="tbl stack">{children}</table>
    </div>
  );
}
