import Link from 'next/link';
import type { LearnSlug } from './content';

/** To the page that explains delivery, or the transfer of a digital original. */
export const LearnLink = ({ about, className = '' }: { about: LearnSlug; className?: string }) => (
  <Link href={`/learn/${about}`} className={`link whitespace-nowrap ${className}`}>
    Learn more
  </Link>
);
