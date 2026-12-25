'use client';
import { Bell, BellPlus } from '@/components/icons';
import { Busy } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { usePushAction } from './push-action';

/** "Notify me" in the header, on every page until this device has notifications on. */
export function NotifyMeButton() {
  const { me } = useMe();
  const { state, busy, turnOn, help } = usePushAction();
  if (!me || state === 'hidden') return null;
  if (state === 'on') return help;
  return (
    <>
      <button
        type="button"
        data-notify
        aria-label="Notify me"
        onClick={turnOn}
        disabled={busy}
        className="relative inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-xs max-[389px]:p-2 font-bold text-primary ring-1 ring-primary/20 transition hover:bg-primary hover:text-white disabled:opacity-60 sm:text-sm"
      >
        <Busy on={busy}>
          <Bell className="hidden h-4 w-4 sm:block" />
          <BellPlus className="h-4 w-4 min-[390px]:hidden" />
          <span className="max-[389px]:hidden">Notify me</span>
          <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
          </span>
        </Busy>
      </button>
      {help}
    </>
  );
}
