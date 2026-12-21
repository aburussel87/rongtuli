'use client';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { can, isSuperAdmin, type Staff } from '@/lib/auth';
import { disablePush, enablePush, isIosBrowserTab, pushState, type PushState } from '@/lib/push';
import { PUSH_CONFIGURED } from '@/lib/push-config';
import { useToast } from '@/lib/toast';
import { Bell } from './icons';
import { Modal } from './ui';

type Help = 'ios' | 'blocked';

/** Staff alerts (new reports, new cases) on this device. Only for staff who handle them. */
export function NotifyMe({ me }: { me: Staff }) {
  const toast = useToast();
  const [state, setState] = useState<PushState | null>(null);
  const [help, setHelp] = useState<Help | null>(null);
  useEffect(() => {
    void pushState().then(setState);
  }, []);
  const turnOn = useMutation({
    mutationFn: enablePush,
    onSuccess: (next) => {
      setState(next);
      if (next === 'on') toast('You’ll get alerts for new reports and cases on this device', { tone: 'good' });
      if (next === 'blocked') setHelp('blocked');
    },
  });
  const turnOff = useMutation({ mutationFn: disablePush, onSuccess: () => setState('ask') });

  const handles = isSuperAdmin(me) || can(me, 'reports') || can(me, 'disputes');
  if (!PUSH_CONFIGURED || !handles || !state || state === 'off') return null;
  const helpNeeded: Help | null = state === 'blocked' ? 'blocked' : state === 'unsupported' && isIosBrowserTab() ? 'ios' : null;
  if (state === 'unsupported' && !helpNeeded) return null;

  return (
    <>
      {state === 'on' ? (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-white/5 px-2.5 py-2 text-xs text-white/70">
          <span className="flex items-center gap-1.5">
            <Bell className="h-3.5 w-3.5" /> Alerts on
          </span>
          <button className="font-semibold text-white/80 hover:text-white" disabled={turnOff.isPending} onClick={() => turnOff.mutate()}>
            Turn off
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={turnOn.isPending}
          onClick={() => (state === 'ask' ? turnOn.mutate() : setHelp(helpNeeded))}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-white hover:bg-primary-2 disabled:opacity-60"
        >
          <Bell className="h-4 w-4" /> Notify me of new reports & cases
        </button>
      )}
      <Modal open={help !== null} onClose={() => setHelp(null)} title={help === 'ios' ? 'Alerts on iPhone and iPad' : 'Notifications are blocked'}>
        {help === 'ios' ? (
          <ol className="list-decimal space-y-2 pl-5 text-sm text-ink-2">
            <li>
              Tap <b>Share</b> (Safari: in the toolbar; Chrome: in the address bar), then <b>Add to Home Screen</b>.
            </li>
            <li>Open the admin panel from that Home Screen icon and sign in.</li>
            <li>
              Tap <b>Notify me of new reports &amp; cases</b> and allow notifications.
            </li>
          </ol>
        ) : (
          <ol className="list-decimal space-y-2 pl-5 text-sm text-ink-2">
            <li>Tap the icon at the left of the address bar (a lock or sliders), or open the browser’s Site settings for this page.</li>
            <li>
              Set <b>Notifications</b> to <b>Allow</b>, reload, and tap <b>Notify me</b> again.
            </li>
            <li>On iPhone or iPad: Settings → Notifications → the admin app → Allow Notifications.</li>
          </ol>
        )}
        <div className="mt-5 flex justify-end">
          <button className="btn btn-soft" onClick={() => setHelp(null)}>
            Got it
          </button>
        </div>
      </Modal>
    </>
  );
}
