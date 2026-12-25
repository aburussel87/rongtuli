import Link from 'next/link';
import { BrandMark } from '@/components/brand-mark';

export const Logo = ({ className = '' }: { className?: string }) => (
  <Link href="/" className={`group flex items-center gap-2 font-display text-[1.375rem] font-extrabold tracking-tight text-ink ${className}`} aria-label="Tulio admin: dashboard">
    <BrandMark size={30} className="transition duration-500 ease-[var(--spring)] group-hover:-rotate-12 group-hover:scale-110" />
    <span className="max-[379px]:hidden">
      tulio <span className="text-xs font-semibold tracking-normal text-muted">admin</span>
    </span>
  </Link>
);
