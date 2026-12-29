'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, get, post } from '@/lib/api';
import { useToast } from '@/lib/toast';
import type { CommissionDetail } from '@/lib/types';

type CommissionModal = null | 'quote' | 'decline' | 'changes' | 'cancel' | 'review' | 'dispute' | 'confirm' | 'pay' | 'send' | 'hand-in' | 'more-time';

/** One commission plus every step either side can take. `text` is the note typed in the open dialog. */
export function useCommission(id: string) {
  const qc = useQueryClient();
  const toast = useToast();
  const [modal, setModal] = useState<CommissionModal>(null);
  const [text, setText] = useState('');

  const query = useQuery({ queryKey: ['commission', id], queryFn: () => get<CommissionDetail>(`/commissions/${id}`) });
  const act = useMutation({
    mutationFn: async ({ path, body, file, fields }: { path: string; body?: unknown; file?: Blob; fields?: Record<string, string>; done?: string; stay?: boolean }) => {
      if (file) {
        const fd = new FormData();
        for (const [name, value] of Object.entries(fields ?? {})) if (value.trim()) fd.append(name, value.trim());
        fd.append('file', file);
        return api(`/commissions/${id}/${path}`, { method: 'POST', body: fd });
      }
      return post(`/commissions/${id}/${path}`, body);
    },
    onSuccess: (_d, v) => {
      const msgs: Record<string, string> = {
        quote: 'Quote sent',
        decline: 'Request declined',
        accept: 'Paid. Tulio holds the money, and the artist can start!',
        sketch: 'Sketch sent for review',
        'approve-sketch': 'Sketch approved',
        'request-changes': 'Changes requested',
        preview: 'Delivered. The buyer can now confirm it.',
        arrived: 'Marked as arrived. The buyer can confirm it now.',
        confirm: 'Confirmed. The artist gets the payment.',
        cancel: 'Commission cancelled',
        review: 'Thanks for your review!',
      };
      toast(v.done ?? msgs[v.path] ?? 'Done', { tone: 'good' });
      if (!v.stay) setModal(null);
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
