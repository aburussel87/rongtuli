'use client';
import { useState } from 'react';
import { Busy, Modal } from '@/components/ui';
import { disablePush, enablePush, usePush } from '@/lib/push';
import { useToast } from '@/lib/toast';

/** The iOS share icon (a square with an arrow pointing up), as people see it in Safari and Chrome. */
const ShareIcon = () => (
  <svg viewBox="0 0 24 24" className="inline h-5 w-5 align-text-bottom text-primary" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-label="Share">
    <path d="M12 3v12M8 7l4-4 4 4" />
    <path d="M7 11H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1" />
  </svg>
);

export function IosSteps() {
  return (
    <div className="space-y-4 text-sm text-ink-2">
      <p>On iPhone and iPad, notifications only work from Tulio&apos;s Home Screen app, not from a browser tab.</p>
      <ol className="list-decimal space-y-3 pl-5">
        <li>
          Tap <b>Share</b> <ShareIcon /> (Safari: in the toolbar; Chrome: in the address bar).
        </li>
        <li>
          Choose <b>Add to Home Screen</b>, then <b>Add</b>.
        </li>
        <li>
          Open the app from the new Home Screen icon, sign in (it has its own sign-in), and tap <b>Notify me</b>.
        </li>
      </ol>
      <p className="text-xs text-muted">Needs iOS / iPadOS 16.4 or newer.</p>
    </div>
  );
}

export function BlockedSteps() {
  return (
    <div className="space-y-3 text-sm text-ink-2">
      <p>Notifications are blocked for this site, so the browser won&apos;t ask again.</p>
      <ul className="list-disc space-y-2 pl-5">
        <li>
          <b>Safari on a Mac:</b> open <b>Safari → Settings → Websites → Notifications</b>, set this site to <b>Allow</b>, then reload this page.
        </li>
        <li>
          <b>Other computers or Android:</b> tap the icon left of the address, open <b>Site settings → Notifications</b>, choose <b>Allow</b>, then reload this page.
        </li>
        <li>
          <b>iPhone / iPad app:</b> open <b>Settings → Notifications</b>, pick Tulio and turn on <b>Allow Notifications</b>.
        </li>
      </ul>
    </div>
  );
}

export type PushHelpKind = 'ios-tab' | 'blocked';

function PushHelp({ kind, onClose }: { kind: PushHelpKind | null; onClose: () => void }) {
  return (
    <Modal open={kind !== null} onClose={onClose} title={kind === 'ios-tab' ? 'Get notifications on your iPhone or iPad' : 'Notifications are blocked'}>
      {kind === 'ios-tab' ? <IosSteps /> : <BlockedSteps />}
    </Modal>
  );
}

/** What every "Notify me" button does: asks the browser, or shows the steps. Render `help` beside it. */
export function usePushAction() {
  const state = usePush();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<PushHelpKind | null>(null);
  const turnOn = () => {
    if (state === 'ios-tab') return setKind('ios-tab');
    setBusy(true);
    // Nothing may wait before this call: the question must come straight from the tap. When blocked
    // it is tried as well, since it may have been allowed in the browser's settings since.
    enablePush()
      .then((next) => {
        if (next === 'on') toast('Notifications are on for this device', { tone: 'good' });
        else if (next === 'blocked') setKind('blocked');
        else toast('Your browser didn’t allow notifications. Press the button again and choose Allow.');
      })
      .catch((e: Error) => toast(`Notifications could not be turned on: ${e.message}`, { tone: 'bad' }))
      .finally(() => setBusy(false));
  };
  return { state, busy, turnOn, help: <PushHelp kind={kind} onClose={() => setKind(null)} /> };
}

/** This device: on or off, or the steps to get there. */
export function ThisDevice({ why }: { why: string }) {
  const { state, busy, turnOn, help } = usePushAction();
  const [turningOff, setTurningOff] = useState(false);
  if (state === 'hidden') return null;
  return (
    <div className="rounded-2xl bg-surface-2/70 p-4 text-sm">
      {state === 'on' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1">
            <b className="text-good">On</b> for this device.
          </p>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            disabled={turningOff}
            onClick={() => {
              setTurningOff(true);
              void disablePush().finally(() => setTurningOff(false));
            }}
          >
            Turn off here
          </button>
        </div>
      )}
      {state === 'off' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1">
            <b>Off</b> for this device. {why}
          </p>
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={turnOn}>
            <Busy on={busy}>Notify me</Busy>
          </button>
        </div>
      )}
      {state === 'ios-tab' && <IosSteps />}
      {state === 'blocked' && (
        <>
          <BlockedSteps />
          <button type="button" className="btn btn-soft btn-sm mt-4" disabled={busy} onClick={turnOn}>
            <Busy on={busy}>I&apos;ve allowed it, try again</Busy>
          </button>
        </>
      )}
      {help}
    </div>
  );
}
