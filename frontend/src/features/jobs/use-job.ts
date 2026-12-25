'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, post } from '@/lib/api';
import { useToast } from '@/lib/toast';
import type { JobDetail } from './types';

const DONE = { close: 'Job closed', reopen: 'Back on the board', withdraw: 'Application withdrawn', apply: 'Your offer is sent' };

/** One job, and what its poster or an artist can do with it. */
export function useJob(id: string) {
  const qc = useQueryClient();
  const toast = useToast();
  const query = useQuery({ queryKey: ['job', id], queryFn: () => get<JobDetail>(`/jobs/${id}`) });
  const act = useMutation({
    mutationFn: ({ path, body }: { path: keyof typeof DONE; body?: unknown }) => post<JobDetail>(`/jobs/${id}/${path}`, body),
    onSuccess: (job, { path }) => {
      qc.setQueryData(['job', id], job);
      void qc.invalidateQueries({ queryKey: ['jobs'] });
      void qc.invalidateQueries({ queryKey: ['credits'] });
      toast(DONE[path], { tone: 'good' });
    },
  });
  return { query, act };
}
export type JobActions = ReturnType<typeof useJob>['act'];
