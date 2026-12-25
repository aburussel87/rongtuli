'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Briefcase, Images, User } from '@/components/icons';
import { Busy, ErrorBox, Field } from '@/components/ui';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import type { MyJobs } from '@/features/jobs/types';
import { get, post } from '@/lib/api';
import type { Pricing } from '@/lib/pricing';
import { useToast } from '@/lib/toast';
import type { ArtworkCard, ArtworkDetail, Paginated } from '@/lib/types';
import { DaysPicker } from './days-picker';
import type { Promotion } from './types';

type Kind = 'ARTWORK' | 'PROFILE' | 'JOB';

const KINDS = [
  { value: 'ARTWORK', label: 'An artwork', note: 'Feed and Explore', Icon: Images },
  { value: 'PROFILE', label: 'My profile', note: 'Feed and Explore', Icon: User },
  { value: 'JOB', label: 'A job I posted', note: 'Feed and Jobs', Icon: Briefcase },
] as const;

/** Promotes something of my own. It is already on Tulio, so it starts at once. */
export function PromoteForm({ pricing }: { pricing: Pricing }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { gate, dialog } = useAdultGate();
  const params = useSearchParams();
  const [kind, setKind] = useState<Kind>(params.get('job') ? 'JOB' : 'ARTWORK');
  const [target, setTarget] = useState(params.get('job') ?? params.get('artwork') ?? '');
  const [days, setDays] = useState(7);

  const works = useQuery({ queryKey: ['my-artworks', 'promotable'], queryFn: () => get<Paginated<ArtworkCard>>('/me/artworks?status=PUBLISHED&limit=60') });
  // Opened from an artwork's Promote button: it may be older than the newest ones above.
  const presetId = params.get('artwork');
  const preset = useQuery({ queryKey: ['artwork', presetId], queryFn: () => get<ArtworkDetail>(`/artworks/${presetId}`), enabled: !!presetId });
  const jobs = useQuery({ queryKey: ['jobs', 'mine'], queryFn: () => get<MyJobs>('/jobs/mine') });
  const older = preset.data?.isOwner && preset.data.status === 'PUBLISHED' && !works.data?.data.some((a) => a.id === presetId) ? [preset.data] : [];
  const myWorks = [...older, ...(works.data?.data ?? [])].filter((a) => !a.isMature);
  const options =
    kind === 'ARTWORK' ? myWorks : kind === 'JOB' ? (jobs.data?.posted.filter((j) => j.acceptsApplications) ?? []) : [];
  const chosen = options.some((o) => o.id === target) ? target : (options[0]?.id ?? '');
  const loading = kind === 'ARTWORK' ? works.isLoading || preset.isLoading : kind === 'JOB' && jobs.isLoading;

  const send = useMutation({
    mutationFn: () => post<Promotion[]>('/promotions', { kind, days, ...(kind === 'PROFILE' ? {} : { targetId: chosen }) }),
    onSuccess: (list) => {
      qc.setQueryData(['promotions', 'mine'], list);
      toast('Your promotion is running', { tone: 'good' });
    },
  });
  const dayCents = { ARTWORK: pricing.regular.artworkDayCents, PROFILE: pricing.regular.profileDayCents, JOB: pricing.regular.jobDayCents }[kind];
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        gate(() => send.mutate());
      }}
    >
      <fieldset className="grid grid-cols-3 gap-2 sm:gap-3">
        <legend className="label">What do you want more people to see?</legend>
        {KINDS.map(({ value, label, note, Icon }) => (
          <label
            key={value}
            className="cursor-pointer rounded-2xl p-3 text-center ring-1 ring-line transition hover:bg-surface-2 has-checked:bg-primary-soft has-checked:ring-2 has-checked:ring-primary has-focus-visible:ring-2 has-focus-visible:ring-primary sm:p-4"
          >
            <input type="radio" name="promo-kind" className="sr-only" checked={kind === value} onChange={() => setKind(value)} />
            <Icon size={24} className="mx-auto text-primary" />
            <span className="mt-1.5 block text-[13px] font-bold leading-tight sm:text-sm">{label}</span>
            <span className="mt-0.5 block text-[11px] text-muted sm:text-xs">{note}</span>
          </label>
        ))}
      </fieldset>
      {kind !== 'PROFILE' &&
        (options.length ? (
          <Field label={kind === 'ARTWORK' ? 'Which artwork?' : 'Which job?'} htmlFor="promo-target">
            <select id="promo-target" className="field" value={chosen} onChange={(e) => setTarget(e.target.value)}>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          !loading && <p className="text-sm text-muted">{kind === 'ARTWORK' ? 'You have no published artwork to promote yet.' : 'You have no open job to promote.'}</p>
        ))}
      <DaysPicker days={days} onChange={setDays} dayCents={dayCents} isFree={pricing.isFree} />
      <ErrorBox error={send.error} />
      <button className="btn btn-primary" disabled={send.isPending || loading || (kind !== 'PROFILE' && !chosen)}>
        <Busy on={send.isPending}>Start promotion</Busy>
      </button>
      {dialog}
    </form>
  );
}
