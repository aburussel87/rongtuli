/* Copied from frontend/src/components/loader/index.tsx by scripts/sync-shared.ts. Edit it there. */
import type { ReactNode } from 'react';
import { Picture } from './picture';
import { Spinner } from './spinner';

/*
 * Every loading state of the site and the admin panel comes from this folder:
 *   picture.tsx  the animated picture      spinner.tsx  the small one for buttons
 *   loader.css   how loaders fade in       index.tsx    the sizes and places they are used in
 * Edit it in frontend/ only. The admin panel copies it (admin/scripts/sync-shared.ts).
 */
export { Spinner };

export function Loader({ size = 'md', label = 'Loading' }: { size?: 'sm' | 'md'; label?: string }) {
  return (
    <span role="status" aria-label={label} className={`loader-in block ${size === 'sm' ? 'h-16 w-16' : 'h-36 w-36'}`}>
      <Picture />
    </span>
  );
}

/** While a whole page, or its main list, is loading. */
export function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <Loader />
    </div>
  );
}

/** While one card or panel of a page is loading. */
export function SectionLoader({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center py-4">
      <Loader size="sm" label={label} />
    </div>
  );
}

/** A button's content: shows the spinner while its action runs, with other words if `label` is given. */
export function Busy({ on, label, children }: { on?: boolean; label?: ReactNode; children: ReactNode }) {
  return (
    <>
      {on && <Spinner />}
      {on && label ? label : children}
    </>
  );
}
