'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { get, patch } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { disablePush, enablePush, isIosBrowserTab, pushState, type PushState } from '@/lib/push';
import { PUSH_CONFIGURED } from '@/lib/push-config';
import { useToast } from '@/lib/toast';
import { Bell, Close } from './icons';
import { ErrorBox, Modal } from './ui';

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

// ---- This browser's push state, shared by the header button, Settings and the Messages prompt ----

let deviceState: PushState | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<(s: PushState | null) => void>();

function setDeviceState(s: PushState) {
  deviceState = s;
  listeners.forEach((l) => l(s));
}

function useDeviceState() {
  const [state, setState] = useState<PushState | null>(deviceState);
  useEffect(() => {
    listeners.add(setState);
    if (deviceState === null && !loading) loading = pushState().then(setDeviceState);
    else setState(deviceState);
    return () => void listeners.delete(setState);
  }, []);
  return state;
}

/** Turn on from a click: asks the browser, then registers this device. Shares the result everywhere. */
function useTurnOn(onBlocked?: () => void) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: enablePush,
    onSuccess: (next) => {
      setDeviceState(next);
      if (next === 'on') toast('Notifications are on for this device', { tone: 'good' });
      if (next === 'blocked') onBlocked?.();
      void qc.invalidateQueries({ queryKey: ['push-settings'] });
    },
  });
}

/** What the "how to" dialog explains: adding to the Home Screen (iPhone/iPad), or unblocking. */
type Help = 'ios' | 'blocked';

function helpFor(state: PushState | null): Help | null {
  if (state === 'blocked') return 'blocked';
  if (state === 'unsupported' && isIosBrowserTab()) return 'ios';
  return null;
}

/** The iOS share icon (a square with an arrow pointing up), as people see it in Safari and Chrome. */
const ShareIcon = () => (
  <svg viewBox="0 0 24 24" className="inline h-5 w-5 -translate-y-0.5 text-primary" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-label="Share">
    <path d="M12 15V3M8 7l4-4 4 4" />
    <path d="M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2" />
  </svg>
);

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-bold text-ink">{n}</span>
      <span>{children}</span>
    </li>
  );
}

function HelpDialog({ help, onClose }: { help: Help | null; onClose: () => void }) {
  const [device, setDevice] = useState('iPhone');
  useEffect(() => {
    // iPadOS reports itself as a Mac with a touch screen.
    setDevice(/iPhone|iPod/.test(navigator.userAgent) ? 'iPhone' : 'iPad');
  }, []);
  return (
    <Modal open={help !== null} onClose={onClose} title={help === 'ios' ? `Get notifications on your ${device}` : 'Notifications are blocked'}>
      <div className="mb-4 flex items-center gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
          <Bell className="h-6 w-6" />
        </span>
        <p className="text-sm text-ink-2">Know the moment someone messages you, buys your work or moves a commission forward, even when Tulio is closed.</p>
      </div>
      {help === 'ios' ? (
        <>
          <p className="mb-2 text-sm font-semibold">On {device}, notifications need Tulio on your Home Screen:</p>
          <ol className="space-y-2.5 text-sm text-ink-2">
            <Step n={1}>
              Tap <ShareIcon /> <b>Share</b> (Safari: in the toolbar; Chrome: in the address bar).
            </Step>
            <Step n={2}>
              Choose <b>Add to Home Screen</b>, then <b>Add</b>.
            </Step>
            <Step n={3}>
              Open <b>Tulio</b> from your Home Screen, sign in, and tap <b>Notify me</b>.
            </Step>
          </ol>
        </>
      ) : (
        <>
          <p className="mb-2 text-sm font-semibold">This browser was told not to show Tulio&apos;s notifications. To allow them:</p>
          <ol className="space-y-2.5 text-sm text-ink-2">
            <Step n={1}>
              Tap the icon at the left of the address bar (a lock or sliders), or open the browser&apos;s <b>Site settings</b> for tulio.bd.
            </Step>
            <Step n={2}>
              Set <b>Notifications</b> to <b>Allow</b>.
            </Step>
            <Step n={3}>
              Reload this page and tap <b>Notify me</b> again.
            </Step>
          </ol>
          <p className="mt-3 text-xs text-muted">On iPhone or iPad: Settings → Notifications → Tulio → Allow Notifications.</p>
        </>
      )}
      <div className="mt-5 flex justify-end">
        <button className="btn btn-soft" onClick={onClose}>
          Got it
        </button>
      </div>
    </Modal>
  );
}

// ---- Header: "Notify me" ----

/**
 * Shown in the header on every page until this device has notifications on. Where the browser can
 * ask (Android, computers, the iPhone/iPad Home Screen app) it asks right away; in an iPhone/iPad
 * browser tab, or when blocked, it explains what to do instead. Hidden where push can't work at all.
 */
export function NotifyMeButton() {
  const { me } = useMe();
  const state = useDeviceState();
  const [help, setHelp] = useState<Help | null>(null);
  const turnOn = useTurnOn(() => setHelp('blocked'));
  if (!me || !PUSH_CONFIGURED) return null;
  const canAsk = state === 'ask';
  const helpNeeded = helpFor(state);
  if (!canAsk && !helpNeeded) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => (canAsk ? turnOn.mutate() : setHelp(helpNeeded))}
        disabled={turnOn.isPending}
        className="relative inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary ring-1 ring-primary/20 transition hover:bg-primary hover:text-white disabled:opacity-60 sm:text-sm"
      >
        <Bell className="h-4 w-4" />
        Notify me
        <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5" aria-hidden>
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
        </span>
      </button>
      <HelpDialog help={help} onClose={() => setHelp(null)} />
    </>
  );
}

// ---- Settings → Notifications ----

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
  const [help, setHelp] = useState<Help | null>(null);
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
      <HelpDialog help={help} onClose={() => setHelp(null)} />
    </section>
  );
}

// ---- Messages page nudge ----

const DISMISS_KEY = 'tulio.pushPromptDismissed';

/** A one-time nudge on the Messages page, only where turning notifications on would work. */
export function PushPrompt() {
  const device = useDeviceState();
  const [hidden, setHidden] = useState(true);
  useEffect(() => setHidden(localStorage.getItem(DISMISS_KEY) === '1'), []);
  const turnOn = useTurnOn();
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
