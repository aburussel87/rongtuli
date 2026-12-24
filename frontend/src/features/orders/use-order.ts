'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { get, post } from '@/lib/api';
import { useToast } from '@/lib/toast';
import type { Order } from '@/lib/types';

export type OrderSide = 'buyer' | 'seller';

type OrderModal = null | 'ship' | 'cancel' | 'review' | 'dispute';

/** One order plus everything that can be done to it. `text` is the note typed in the open dialog. */
export function useOrder(id: string) {
  const qc = useQueryClient();
  const toast = useToast();
  const [modal, setModal] = useState<OrderModal>(null);
  const [text, setText] = useState('');
  const query = useQuery({ queryKey: ['order', id], queryFn: () => get<Order>(`/orders/${id}`) });
  const act = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown }) => (path === 'dispute' ? post('/disputes', body) : post(`/orders/${id}/${path}`, body)),
    onSuccess: (_d, v) => {
      const msgs: Record<string, string> = {
        ship: 'Marked as shipped. The buyer has been told.',
        received: 'Thanks! The artist will be paid.',
        cancel: 'Order cancelled and refunded',
        review: 'Thanks for your review!',
        dispute: 'Case opened. Support will be in touch.',
      };
      toast(msgs[v.path] ?? 'Done', { tone: 'good' });
      setModal(null);
      setText('');
      void qc.invalidateQueries({ queryKey: ['order', id] });
      void qc.invalidateQueries({ queryKey: ['orders'] });
      void qc.invalidateQueries({ queryKey: ['studio'] });
    },
  });

  return { query, act, modal, setModal, text, setText };
}

export type OrderState = ReturnType<typeof useOrder>;
