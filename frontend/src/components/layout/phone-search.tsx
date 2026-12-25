'use client';
import { useState } from 'react';
import { Close, Search } from '@/components/icons';
import { SearchBox } from './search-box';

/** Phones: a button in the header that opens the search box over the whole header. */
export function PhoneSearch() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Search" aria-expanded={open} className="rounded-full p-2 text-ink hover:bg-surface-2 md:hidden">
        <Search />
      </button>
      {open && (
        <div className="absolute inset-0 z-10 flex animate-fade-in items-center gap-2 bg-page px-4 md:hidden" onKeyDown={(e) => e.key === 'Escape' && close()}>
          <SearchBox autoFocus onSearch={close} className="min-w-0 flex-1" />
          <button type="button" onClick={close} aria-label="Close search" className="-mr-2 shrink-0 rounded-full p-2 text-muted hover:bg-surface-2">
            <Close />
          </button>
        </div>
      )}
    </>
  );
}
