'use client';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { date } from '@/lib/format';
import { SettingsSection } from './settings-section';
import type { MyProfile } from './types';

export function AccountSection({ me, refresh }: { me: MyProfile; refresh: () => void }) {
  const { gate, dialog } = useAdultGate();
  return (
    <SettingsSection title="Account">
      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-muted">Username</dt>
          <dd className="font-semibold">@{me.username}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-muted">Email</dt>
          <dd className="truncate font-semibold">{me.email}</dd>
        </div>
        <div>
          <dt className="text-muted">Member since</dt>
          <dd className="font-semibold">{date(me.createdAt)}</dd>
        </div>
      </dl>
      <div className="mt-5 rounded-2xl bg-surface-2/70 p-4 text-sm">
        <p className="font-semibold">Age confirmation</p>
        {me.adultConfirmedAt ? (
          <p className="text-muted">You confirmed you're 18 or older on {date(me.adultConfirmedAt)}. You can buy, sell and take commissions.</p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted">Buying, selling and commissions are for people aged 18 and over.</p>
            <button className="btn btn-soft btn-sm" onClick={() => gate(refresh)}>
              I'm 18 or older
            </button>
          </div>
        )}
      </div>
      {dialog}
    </SettingsSection>
  );
}
