'use client';
import Link from 'next/link';
import { BrandMark } from '@/components/brand-mark';

export const Logo = ({ className = '' }: { className?: string }) => (
  <Link href="/" className={`flex items-center gap-2 text-xl font-extrabold tracking-tight text-ink ${className}`} aria-label="Tulio home">
    <BrandMark size={30} />
    <span className="max-[359px]:hidden">tulio</span>
  </Link>
);
