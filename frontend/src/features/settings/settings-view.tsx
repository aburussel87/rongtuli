'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { Gear } from '@/components/icons';
import { ErrorBox } from '@/components/ui';
import { DeviceList } from '@/features/devices/device-list';
import { PushSettingsSection } from '@/features/push/push-settings-section';
import { get } from '@/lib/api';
import { AccountSection } from './account-section';
import { AppearanceSection } from './appearance-section';
import { CloseAccountSection } from './close-account-section';
import { KeysSection } from './keys-section';
import { SettingsSection } from './settings-section';
import type { MyProfile } from './types';

export function SettingsView() {
  const qc = useQueryClient();
  const p = useQuery({ queryKey: ['my-profile'], queryFn: () => get<MyProfile>('/me/profile') });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['my-profile'] });
    void qc.invalidateQueries({ queryKey: ['me'] });
  };

  if (p.isLoading) return <PageSkeleton />;
  if (!p.data) return <ErrorBox error={p.error} />;
  const me = p.data;

  return (
    <div>
      <PageHeader
        title="Settings"
        icon={<Gear size={22} />}
        action={
          <Link href={`/@${me.username}`} className="link text-sm">
            View or edit your profile →
          </Link>
        }
      />

      <div className="mb-5">
        <AppearanceSection />
      </div>
      {/* Two columns on wide screens, so the page fills the space beside the navbar. */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <div className="min-w-0 space-y-5">
          <AccountSection me={me} refresh={refresh} />
          <PushSettingsSection />
          <KeysSection />
        </div>
        <div className="min-w-0 space-y-5">
          <SettingsSection title="Signing in" id="sign-in">
            <p className="text-sm text-ink-2">
              Tulio doesn&apos;t use passwords. You sign in with Google or with a one-time code sent to{' '}
              <b className="break-all">{me.email}</b>.
            </p>
          </SettingsSection>
          <DeviceList />
          <CloseAccountSection />
        </div>
      </div>
    </div>
  );
}
