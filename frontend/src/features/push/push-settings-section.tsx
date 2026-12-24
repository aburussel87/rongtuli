'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Bell } from '@/components/icons';
import { ErrorBox } from '@/components/ui';
import { get, patch } from '@/lib/api';
import { disablePush } from '@/lib/push';
import { PUSH_CONFIGURED } from '@/lib/push-config';
import { setDeviceState, useDeviceState } from './device-state';
import { helpFor, PushHelpDialog, type PushHelp } from './push-help';
import { useTurnOn } from './use-turn-on';

interface PushSettings {
  available: boolean;
  messages: boolean;
  orders: boolean;
  social: boolean;
  devices: number;
}

const KINDS: { key: 'messages' | 'orders' | 'social'; label: string; hint: string }[] = [
  { key: 'messages', label: 'Messages', hint: 'New chat messages' },
  { key: 'orders', label: 'Orders & commissions', hint: 'Sales, shipping, payments, commission steps and cases' },
  { key: 'social', label: 'Comments, reviews & followers', hint: 'Activity on your art and profile' },
];

function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${on ? 'bg-primary' : 'bg-line'}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

/** Settings → Notifications: the same Notify me on this device, plus which kinds to push. */
export function PushSettingsSection() {
  const qc = useQueryClient();
  const device = useDeviceState();
  const [help, setHelp] = useState<PushHelp | null>(null);
  const s = useQuery({ queryKey: ['push-settings'], queryFn: () => get<PushSettings>('/push/settings'), enabled: PUSH_CONFIGURED });
  const turnOn = useTurnOn(() => setHelp('blocked'));
  const turnOff = useMutation({
    mutationFn: disablePush,
    onSuccess: () => {
      setDeviceState('ask');
      void qc.invalidateQueries({ queryKey: ['push-settings'] });
    },
  });
  const save = useMutation({
    mutationFn: (body: Partial<Record<'messages' | 'orders' | 'social', boolean>>) => patch<PushSettings>('/push/settings', body),
    onSuccess: (data) => qc.setQueryData(['push-settings'], data),
  });

  if (!PUSH_CONFIGURED || !device || device === 'off') return null;
  const helpNeeded = helpFor(device);

  return (
    <section className="card scroll-mt-24 p-5 sm:p-6" id="notifications">
      <h2 className="h2 mb-4">Notifications</h2>

      <div className="rounded-2xl bg-surface-2/70 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold">On this device</p>
            <p className="text-muted">
              {device === 'on' && 'You get notifications here, even when Tulio is closed.'}
              {device === 'ask' && 'Get notified about messages and orders, even when Tulio is closed.'}
              {device === 'blocked' && 'Notifications are blocked for Tulio in this browser.'}
              {device === 'unsupported' &&
                (helpNeeded === 'ios' ? 'On iPhone and iPad, notifications work once Tulio is on your Home Screen.' : 'This browser can’t show notifications from websites.')}
            </p>
          </div>
          {device === 'on' && (
            <button className="btn btn-soft btn-sm" disabled={turnOff.isPending} onClick={() => turnOff.mutate()}>
              Turn off
            </button>
          )}
          {device === 'ask' && (
            <button className="btn btn-primary btn-sm" disabled={turnOn.isPending} onClick={() => turnOn.mutate()}>
              <Bell className="h-4 w-4" /> Notify me
            </button>
          )}
          {helpNeeded && (
            <button className="btn btn-primary btn-sm" onClick={() => setHelp(helpNeeded)}>
              {helpNeeded === 'ios' ? 'Show me how' : 'How to allow'}
            </button>
          )}
        </div>
        <ErrorBox error={turnOn.error} />
      </div>

      {s.data && (
        <ul className="mt-4 divide-y divide-line">
          {KINDS.map((k) => (
            <li key={k.key} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{k.label}</p>
                <p className="text-xs text-muted">{k.hint}</p>
              </div>
              <Switch label={k.label} on={s.data[k.key]} disabled={save.isPending} onChange={(v) => save.mutate({ [k.key]: v })} />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted">These choices apply to all your devices. Notices from moderators are only shown on the site.</p>
      <ErrorBox error={save.error} />
      <PushHelpDialog help={help} onClose={() => setHelp(null)} />
    </section>
  );
}
