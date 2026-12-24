'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { ErrorBox, PageLoader } from '@/components/ui';
import { DeviceList } from '@/features/devices/device-list';
import { PushSettingsSection } from '@/features/push/push-settings-section';
import { get } from '@/lib/api';
import { AccountSection } from './account-section';
import { CloseAccountSection } from './close-account-section';
import { SettingsSection } from './settings-section';
import type { MyProfile } from './types';

export function SettingsView() {
  const qc = useQueryClient();
  const p = useQuery({ queryKey: ['my-profile'], queryFn: () => get<MyProfile>('/me/profile') });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['my-profile'] });
    void qc.invalidateQueries({ queryKey: ['me'] });
  };

  if (p.isLoading) return <PageLoader />;
  if (!p.data) return <ErrorBox error={p.error} />;
  const me = p.data;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="h1">Settings</h1>
        <Link href={`/@${me.username}`} className="link text-sm">
          View or edit your profile →
        </Link>
      </div>

      <AccountSection me={me} refresh={refresh} />
      <PushSettingsSection />

      <SettingsSection title="Signing in" id="sign-in">
        <p className="text-sm text-ink-2">
          Tulio doesn&apos;t use passwords. You sign in with Google or with a one-time code sent to{' '}
          <b className="break-all">{me.email}</b>.
        </p>
      </SettingsSection>

      <DeviceList />
      <CloseAccountSection />
    </div>
  );
}
