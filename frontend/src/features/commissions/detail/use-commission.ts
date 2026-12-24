'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, get, post } from '@/lib/api';
import { useToast } from '@/lib/toast';
import type { CommissionDetail } from '@/lib/types';

type CommissionModal = null | 'quote' | 'decline' | 'changes' | 'cancel' | 'review' | 'dispute';

/** One commission plus every step either side can take. `text` is the note typed in the open dialog. */
export function useCommission(id: string) {
  const qc = useQueryClient();
  const toast = useToast();
  const [modal, setModal] = useState<CommissionModal>(null);
  const [text, setText] = useState('');

  const query = useQuery({ queryKey: ['commission', id], queryFn: () => get<CommissionDetail>(`/commissions/${id}`) });
  const act = useMutation({
    mutationFn: async ({ path, body, file }: { path: string; body?: unknown; file?: File }) => {
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        return api(`/commissions/${id}/${path}`, { method: 'POST', body: fd });
      }
      return path === 'dispute' ? post('/disputes', body) : post(`/commissions/${id}/${path}`, body);
    },
    onSuccess: (_d, v) => {
      const msgs: Record<string, string> = {
        quote: 'Quote sent',
        decline: 'Request declined',
        accept: 'Deposit paid. The artist can start!',
        sketch: 'Sketch sent for review',
        'approve-sketch': 'Sketch approved',
        'request-changes': 'Changes requested',
        preview: 'Final preview sent',
        'pay-balance': 'Paid. Your final file is ready to download.',
        cancel: 'Commission cancelled',
        review: 'Thanks for your review!',
        dispute: 'Case opened. Support will be in touch.',
      };
      toast(msgs[v.path] ?? 'Done', { tone: 'good' });
      setModal(null);
      setText('');
      void qc.invalidateQueries({ queryKey: ['commission', id] });
      void qc.invalidateQueries({ queryKey: ['commissions'] });
      if (query.data?.conversationId) void qc.invalidateQueries({ queryKey: ['thread', query.data.conversationId] });
    },
    onError: (e) => toast((e as Error).message, { tone: 'bad' }),
  });

  return { query, act, modal, setModal, text, setText };
}

export type CommissionState = ReturnType<typeof useCommission>;
