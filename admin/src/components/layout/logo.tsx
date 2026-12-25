import Link from 'next/link';
import { BrandMark, Wordmark } from '@/components/logo';

/** On narrow phones only the mark, unless `full`. */
export const Logo = ({ className = '', full = false }: { className?: string; full?: boolean }) => (
  <Link href="/" className={`group flex items-center gap-2 font-display text-[1.375rem] font-extrabold tracking-tight text-ink ${className}`} aria-label="Tulio admin: dashboard">
    <BrandMark size={30} className="transition duration-500 ease-[var(--spring)] group-hover:-rotate-12 group-hover:scale-110" />
    <span data-wordmark={full ? undefined : ''} className={full ? '' : 'max-[379px]:hidden'}>
      <Wordmark /> <span className="text-xs font-semibold tracking-normal text-muted">admin</span>
    </span>
  </Link>
);
