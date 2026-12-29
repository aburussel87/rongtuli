'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Filters, ListView, NoteDialog, PageHeader, PersonLink, SearchField, StatusPill, TableCard, useDebounced, useList } from '@/components/admin';
import { Briefcase, Check, Close, Menu, Trash } from '@/components/icons';
import { Tabs } from '@/components/ui';
import { post } from '@/lib/api';
import { date, money, SITE_URL } from '@/lib/format';
import { formLabel, type WorkForm } from '@/features/commissions/words';
import { useToast } from '@/lib/toast';
import type { Person } from '@/lib/types';

interface JobRow {
  id: string;
  title: string;
  status: 'OPEN' | 'CLOSED' | 'FILLED' | 'REMOVED';
  form: WorkForm;
  budgetMinCents: number;
  budgetMaxCents: number;
  deadline: string;
  applicationCount: number;
  maxApplications: number;
  poster: Person;
  removedNote: string | null;
}

const TABS = [
  { value: 'OPEN', label: 'Open', icon: Briefcase },
  { value: 'FILLED', label: 'Artist chosen', icon: Check },
  { value: 'CLOSED', label: 'Closed', icon: Close },
  { value: 'REMOVED', label: 'Removed', icon: Trash },
  { value: '', label: 'All', icon: Menu },
];
const STATUS = { OPEN: 'Open', FILLED: 'Artist chosen', CLOSED: 'Closed', REMOVED: 'Removed' };

export function JobsView() {
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('OPEN');
  const [removing, setRemoving] = useState<JobRow | null>(null);
  const q = useList<JobRow>('jobs', '/admin/jobs', { q: useDebounced(search), status });
  const remove = useMutation({
    mutationFn: (note: string) => post(`/admin/jobs/${removing!.id}/remove`, { note }),
    onSuccess: () => {
      toast('Job removed. The poster was told.', { tone: 'good' });
      setRemoving(null);
      void qc.invalidateQueries({ queryKey: ['jobs'] });
    },
  });
  return (
    <div>
      <PageHeader title="Jobs" note="Work that members look for an artist for." />
      <Tabs tabs={TABS} value={status} onChange={setStatus} />
      <Filters>
        <SearchField label="Search jobs" placeholder="Search title or @username" value={search} onChange={setSearch} />
      </Filters>
      <ListView query={q}>
        {(rows) => (
          <TableCard empty={!rows.length}>
            <thead>
              <tr>
                <th>Job</th>
                <th>Kind</th>
                <th>By</th>
                <th>Budget</th>
                <th>Applied</th>
                <th>Last day</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((j) => (
                <tr key={j.id}>
                  <td className="main break-words">
                    <a href={`${SITE_URL}/jobs/${j.id}`} target="_blank" rel="noreferrer" className="font-semibold hover:underline">
                      {j.title} ↗
                    </a>
                    {j.removedNote && <span className="block text-xs font-normal text-muted">{j.removedNote}</span>}
                  </td>
                  <td data-label="Kind">{formLabel(j.form)}</td>
                  <td data-label="By">
                    <PersonLink person={j.poster} />
                  </td>
                  <td data-label="Budget">
                    {money(j.budgetMinCents)} to {money(j.budgetMaxCents)}
                  </td>
                  <td data-label="Applied">
                    {j.applicationCount} of {j.maxApplications}
                  </td>
                  <td data-label="Last day">{date(j.deadline)}</td>
                  <td data-label="Status">
                    <StatusPill status={j.status} label={STATUS[j.status]} />
                  </td>
                  <td className="actions">
                    {j.status !== 'REMOVED' && (
                      <button className="btn btn-ghost btn-sm text-bad" onClick={() => setRemoving(j)}>
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableCard>
        )}
      </ListView>
      <NoteDialog
        open={!!removing}
        title={`Remove “${removing?.title}”?`}
        body="It is taken off Tulio. The poster sees your note, and artists get back the credits they used on it."
        confirm="Remove"
        danger
        pending={remove.isPending}
        error={remove.error}
        onClose={() => setRemoving(null)}
        onConfirm={(note) => remove.mutate(note)}
      />
    </div>
  );
}
