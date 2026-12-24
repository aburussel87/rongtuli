'use client';
import { useEffect, useState } from 'react';
import { Bell, Close } from '@/components/icons';
import { Busy } from '@/components/ui';
import { usePushAction } from './push-action';

const DISMISS_KEY = 'tulio.pushPromptDismissed';

/** A one-time nudge on the Messages page, only where turning notifications on would work. */
export function PushPrompt() {
  const { state, busy, turnOn, help } = usePushAction();
  const [hidden, setHidden] = useState(true);
  useEffect(() => setHidden(localStorage.getItem(DISMISS_KEY) === '1'), []);
  if (hidden || state !== 'off') return help;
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
      <button className="btn btn-primary btn-sm shrink-0" disabled={busy} onClick={turnOn}>
        <Busy on={busy}>
          Turn on
        </Busy>
      </button>
      <button type="button" onClick={dismiss} aria-label="Not now" className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-surface-2">
        <Close className="h-4 w-4" />
      </button>
      {help}
    </div>
  );
}
