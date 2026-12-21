'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { get, patch } from '@/lib/api';
import { disablePush, enablePush, isIosBrowserTab, pushState, type PushState } from '@/lib/push';
import { PUSH_CONFIGURED } from '@/lib/push-config';
import { useToast } from '@/lib/toast';
import { Bell, Close } from './icons';
import { ErrorBox } from './ui';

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

/** This browser's push state, refreshed on demand. */
function useDeviceState() {
  const [state, setState] = useState<PushState | null>(null);
  useEffect(() => {
    void pushState().then(setState);
  }, []);
  return [state, setState] as const;
}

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

/** Settings → Notifications: this device on/off, plus which kinds to push. */
export function PushSettingsSection() {
  const qc = useQueryClient();
  const toast = useToast();
  const [device, setDevice] = useDeviceState();
  const s = useQuery({ queryKey: ['push-settings'], queryFn: () => get<PushSettings>('/push/settings'), enabled: PUSH_CONFIGURED });
  const turnOn = useMutation({
    mutationFn: enablePush,
    onSuccess: (next) => {
      setDevice(next);
      if (next === 'on') toast('Notifications are on for this device', { tone: 'good' });
      void qc.invalidateQueries({ queryKey: ['push-settings'] });
    },
  });
  const turnOff = useMutation({
    mutationFn: disablePush,
    onSuccess: () => {
      setDevice('ask');
      void qc.invalidateQueries({ queryKey: ['push-settings'] });
    },
  });
  const save = useMutation({
    mutationFn: (body: Partial<Record<'messages' | 'orders' | 'social', boolean>>) => patch<PushSettings>('/push/settings', body),
    onSuccess: (data) => qc.setQueryData(['push-settings'], data),
  });

  if (!PUSH_CONFIGURED || !device || device === 'off') return null;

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
              {device === 'blocked' && 'Notifications are blocked for Tulio in this browser. Allow them in the browser’s site settings (the icon next to the address), then reload.'}
              {device === 'unsupported' &&
                (isIosBrowserTab()
                  ? 'On iPhone and iPad, add Tulio to your Home Screen first (Share → Add to Home Screen), then open it from there and turn notifications on.'
                  : 'This browser can’t show notifications from websites.')}
            </p>
          </div>
          {device === 'on' && (
            <button className="btn btn-soft btn-sm" disabled={turnOff.isPending} onClick={() => turnOff.mutate()}>
              Turn off
            </button>
          )}
          {device === 'ask' && (
            <button className="btn btn-primary btn-sm" disabled={turnOn.isPending} onClick={() => turnOn.mutate()}>
              Turn on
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
    </section>
  );
}

const DISMISS_KEY = 'tulio.pushPromptDismissed';

/** A one-time nudge on the Messages page, only where turning notifications on would work. */
export function PushPrompt() {
  const toast = useToast();
  const [device, setDevice] = useDeviceState();
  const [hidden, setHidden] = useState(true);
  useEffect(() => setHidden(localStorage.getItem(DISMISS_KEY) === '1'), []);
  const turnOn = useMutation({
    mutationFn: enablePush,
    onSuccess: (next) => {
      setDevice(next);
      if (next === 'on') toast('Notifications are on for this device', { tone: 'good' });
    },
  });
  if (hidden || device !== 'ask') return null;
  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1');
    setHidden(true);
  };
  return (
    <div className="card relative mb-4 flex items-center gap-3 p-4 pr-10">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
        <Bell className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Don’t miss a reply</p>
        <p className="text-xs text-muted">Get a notification when someone messages you, even when Tulio is closed.</p>
      </div>
      <button className="btn btn-primary btn-sm shrink-0" disabled={turnOn.isPending} onClick={() => turnOn.mutate()}>
        Turn on
      </button>
      <button type="button" onClick={dismiss} aria-label="Not now" className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-surface-2">
        <Close className="h-4 w-4" />
      </button>
    </div>
  );
}
