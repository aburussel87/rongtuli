'use client';
import Link from 'next/link';
import { can, useStaff } from '@/lib/auth';

/** @username, leading to the member's page for staff who may open it. */
export function PersonLink({ person }: { person: { id: string; username: string } | null }) {
  const { me } = useStaff();
  if (!person) return <>deleted account</>;
  if (!can(me, 'members')) return <>@{person.username}</>;
  return (
    <Link href={`/users/${person.id}`} className="link">
      @{person.username}
    </Link>
  );
}
