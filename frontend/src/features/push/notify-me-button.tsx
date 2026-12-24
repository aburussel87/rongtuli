'use client';
import { useState } from 'react';
import { Bell } from '@/components/icons';
import { useMe } from '@/lib/auth';
import { PUSH_CONFIGURED } from '@/lib/push-config';
import { useDeviceState } from './device-state';
import { helpFor, PushHelpDialog, type PushHelp } from './push-help';
import { useTurnOn } from './use-turn-on';

/**
 * Shown in the header on every page until this device has notifications on. Where the browser can
 * ask (Android, computers, the iPhone/iPad Home Screen app) it asks right away; in an iPhone/iPad
 * browser tab, or when blocked, it explains what to do instead. Hidden where push can't work at all.
 */
export function NotifyMeButton() {
  const { me } = useMe();
  const state = useDeviceState();
  const [help, setHelp] = useState<PushHelp | null>(null);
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
        <Bell className="hidden h-4 w-4 sm:block" />
        Notify me
        <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5" aria-hidden>
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
        </span>
      </button>
      <PushHelpDialog help={help} onClose={() => setHelp(null)} />
    </>
  );
}
