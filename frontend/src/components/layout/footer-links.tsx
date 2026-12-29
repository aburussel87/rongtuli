'use client';
import Link from 'next/link';

export function FooterLinks({ className = '' }: { className?: string }) {
  const links = [
    ['/about', 'About'],
    ['/help', 'Help'],
    ['/pricing', 'Pricing'],
    ['/learn/delivery', 'How it works'],
    ['/legal/protect', 'Tulio Protect'],
    ['/legal/licensing', 'Licensing'],
    ['/legal/terms', 'Terms'],
    ['/legal/privacy', 'Privacy'],
  ];
  return (
    <p className={`text-xs leading-relaxed text-muted ${className}`}>
      {links.map(([href, label], i) => (
        <span key={href}>
          <Link href={href} className="hover:text-ink">
            {label}
          </Link>
          {i < links.length - 1 && ' · '}
        </span>
      ))}
    </p>
  );
}
