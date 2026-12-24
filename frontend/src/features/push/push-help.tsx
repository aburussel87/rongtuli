'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Bell } from '@/components/icons';
import { Modal } from '@/components/ui';
import { isIosBrowserTab, type PushState } from '@/lib/push';

/** What the "how to" dialog explains: adding to the Home Screen (iPhone/iPad), or unblocking. */
export type PushHelp = 'ios' | 'blocked';

export function helpFor(state: PushState | null): PushHelp | null {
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

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-bold text-ink">{n}</span>
      <span>{children}</span>
    </li>
  );
}

export function PushHelpDialog({ help, onClose }: { help: PushHelp | null; onClose: () => void }) {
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
