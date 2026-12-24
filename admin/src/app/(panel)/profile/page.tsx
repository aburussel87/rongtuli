'use client';
import Link from 'next/link';
import { PageHeader } from '@/components/admin';
import { DeviceList } from '@/components/device-list';
import { NotifySettings } from '@/components/notify-me';
import { Avatar } from '@/components/ui';
import { ROLE_LABEL, useStaff } from '@/lib/auth';

export default function ProfilePage() {
  const { me } = useStaff();
  if (!me) return null;
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Your profile" />
      <section className="card flex flex-wrap items-center gap-4 p-5 sm:p-6">
        <Avatar name={me.displayName} username={me.username} url={me.avatarUrl} size={56} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{me.displayName}</p>
          <p className="truncate text-sm text-muted">
            @{me.username} · {ROLE_LABEL[me.role]}
          </p>
          <p className="truncate text-sm text-muted">{me.email}</p>
        </div>
        <Link href="/change-password?next=/profile" className="btn btn-soft">
          Change password
        </Link>
      </section>
      <NotifySettings me={me} />
      <DeviceList />
    </div>
  );
}
