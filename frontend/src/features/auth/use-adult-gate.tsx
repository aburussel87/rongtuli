'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Busy, ErrorBox, Modal } from '@/components/ui';
import { post } from '@/lib/api';
import { useMe } from '@/lib/auth';
import type { Me } from '@/lib/types';

/**
 * Terms: buying, selling and commissioning need you to be 18+. Asked once, at the moment it's
 * needed, instead of at sign-up.
 */
export function useAdultGate() {
  const { me } = useMe();
  const qc = useQueryClient();
  const [pending, setPending] = useState<null | (() => void)>(null);
  const m = useMutation({
    mutationFn: () => post<Me>('/auth/confirm-adult', { confirm: true }),
    onSuccess: (user) => {
      qc.setQueryData(['me'], (old: Me | null) => (old ? { ...old, adultConfirmed: user.adultConfirmed } : old));
      const next = pending;
      setPending(null);
      next?.();
    },
  });
  const gate = (action: () => void) => {
    if (me?.adultConfirmed) action();
    else setPending(() => action);
  };
  const dialog = (
    <Modal open={pending !== null} onClose={() => setPending(null)} title="Are you 18 or older?">
      <p className="text-sm text-ink-2">
        Buying, selling and commissioning on Tulio are for people aged 18 and over. We only ask once.
      </p>
      <ErrorBox error={m.error} />
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button className="btn btn-ghost" onClick={() => setPending(null)}>
          I'm under 18
        </button>
        <button className="btn btn-primary" disabled={m.isPending} onClick={() => m.mutate()}>
          <Busy on={m.isPending}>
            Yes, I'm 18 or older
          </Busy>
        </button>
      </div>
    </Modal>
  );
  return { gate, dialog };
}
