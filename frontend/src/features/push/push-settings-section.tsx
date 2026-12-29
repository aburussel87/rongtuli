'use client';
import { Skeleton } from '@/components/skeleton';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ErrorBox } from '@/components/ui';
import { get, patch } from '@/lib/api';
import { PUSH_CONFIGURED } from '@/lib/push-config';
import { ThisDevice } from './push-action';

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
  const s = useQuery({ queryKey: ['push-settings'], queryFn: () => get<PushSettings>('/push/settings'), enabled: PUSH_CONFIGURED });
  const save = useMutation({
    mutationFn: (body: Partial<Record<'messages' | 'orders' | 'social', boolean>>) => patch<PushSettings>('/push/settings', body),
    onSuccess: (data) => qc.setQueryData(['push-settings'], data),
  });

  if (!PUSH_CONFIGURED) return null;

  return (
    <section className="card scroll-mt-24 p-5 sm:p-6" id="notifications">
      <h2 className="h2 mb-4">Notifications</h2>

      <ThisDevice why="Get notified about messages and orders, even when Tulio is closed." />

      {s.isLoading && <Skeleton of="lines" />}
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
