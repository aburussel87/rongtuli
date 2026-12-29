'use client';
import { Skeleton } from '@/components/skeleton';
import { Laptop, Phone } from '@/components/icons';
import { Busy, ErrorBox, Pill } from '@/components/ui';
import { date, timeAgo } from '@/lib/format';
import { useDevices, type Device } from './use-devices';

const nameOf = ({ browser, os }: Device['device']) => [browser ?? 'Browser', os && `on ${os}`].filter(Boolean).join(' ');

/** The API notes activity every few minutes, so anything this recent counts as now. */
const ACTIVE_NOW_MS = 10 * 60_000;
function lastActive(d: Device): string {
  if (d.current || Date.now() - new Date(d.lastSeenAt).getTime() < ACTIVE_NOW_MS) return 'Active now';
  const ago = timeAgo(d.lastSeenAt);
  return /^\d+[mhd]$/.test(ago) ? `Active ${ago} ago` : `Active ${ago}`;
}

/** The devices the signed-in member is logged in on. Only ever shown to the member themselves. */
export function DeviceList() {
  const { list, signOut, signOutOthers, trust } = useDevices();
  if (list.isLoading) return <Skeleton of="panel" />;
  const devices = list.data ?? [];
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="h2">Where you&apos;re logged in</h2>
          <p className="mt-1 text-sm text-muted">Only you can see this. Don&apos;t recognise a device? Sign it out.</p>
        </div>
        {devices.length > 1 && (
          <button className="btn btn-soft btn-sm" disabled={signOutOthers.isPending} onClick={() => signOutOthers.mutate()}>
            <Busy on={signOutOthers.isPending}>
              Sign out all others
            </Busy>
          </button>
        )}
      </div>
      <ul className="mt-4 divide-y divide-line">
        {devices.map((d) => {
          const Icon = d.device.type === 'computer' ? Laptop : Phone;
          return (
            <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <Icon />
              </span>
              <div className="min-w-[11rem] flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold">
                  {nameOf(d.device)}
                  {d.current && <Pill tone="good">This device</Pill>}
                  {d.trusted && <Pill tone="info">Trusted</Pill>}
                  {d.adminPanel && <Pill>Admin panel</Pill>}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {lastActive(d)} · Logged in {date(d.createdAt)} · Stays logged in until {date(d.expiresAt)}
                </p>
              </div>
              {d.current ? (
                <button className="btn btn-ghost btn-sm" disabled={trust.isPending} onClick={() => trust.mutate(!d.trusted)}>
                  <Busy on={trust.isPending}>
                    {d.trusted ? 'Stop trusting' : 'Trust this device'}
                  </Busy>
                </button>
              ) : (
                <button
                  className="btn btn-soft btn-sm"
                  aria-label={`Sign out ${nameOf(d.device)}`}
                  disabled={signOut.isPending && signOut.variables === d.id}
                  onClick={() => signOut.mutate(d.id)}
                >
                  <Busy on={signOut.isPending && signOut.variables === d.id}>
                    Sign out
                  </Busy>
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <ErrorBox error={list.error ?? signOut.error ?? signOutOthers.error ?? trust.error} />
    </section>
  );
}
