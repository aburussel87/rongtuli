'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/admin';
import { Busy, ErrorBox, Field } from '@/components/ui';
import { get, put } from '@/lib/api';
import { useToast } from '@/lib/toast';

export default function AnnouncementPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['settings'], queryFn: () => get<{ announcement: string | null }>('/admin/settings') });
  const [text, setText] = useState('');
  useEffect(() => setText(q.data?.announcement ?? ''), [q.data]);
  const save = useMutation({
    mutationFn: () => put('/admin/settings', { announcement: text }),
    onSuccess: () => {
      toast(text.trim() ? 'The announcement is on the site' : 'The announcement is gone', { tone: 'good' });
      void qc.invalidateQueries({ queryKey: ['settings'] });
    },
  });
  if (q.isLoading) return <PageSkeleton />;
  if (!q.data) return <ErrorBox error={q.error} />;
  return (
    <div>
      <PageHeader title="Announcement" note="A bar at the top of the public site. Leave it empty to hide it." />
      <form
        className="card space-y-4 p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Text" htmlFor="announcement">
          <textarea id="announcement" className="field" rows={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Order by Dec 18 to get it before the holidays." />
        </Field>
        <ErrorBox error={save.error} />
        <button className="btn btn-primary" disabled={save.isPending || text === (q.data.announcement ?? '')}>
          <Busy on={save.isPending}>Save</Busy>
        </button>
      </form>
    </div>
  );
}
