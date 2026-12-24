'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ApiError, get, post } from '@/lib/api';
import type { Me } from '@/lib/types';

export const RESEND_SECONDS = 30;

/** Sign-in state: type an email, get a one-time code, enter it. */
export function useEmailSignIn(next: string) {
  const router = useRouter();
  const qc = useQueryClient();
  const providers = useQuery({
    queryKey: ['auth-providers'],
    queryFn: () => get<{ google: boolean; emailCode: boolean; codeLength: number }>('/auth/providers'),
    staleTime: 5 * 60_000,
  });
  const codeLength = providers.data?.codeLength ?? 6;

  const [step, setStep] = useState<'email' | 'code' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [trust, setTrust] = useState(false);
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [wrong, setWrong] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = useMutation({
    mutationFn: () => post<{ ok: true; message: string }>('/auth/email-code', { email }),
    onSuccess: () => {
      setStep('code');
      setCode('');
      setWait(RESEND_SECONDS);
    },
  });

  const verify = useMutation({
    mutationFn: (c: string) => post<{ user: Me; isNew: boolean }>('/auth/email-code/verify', { email, code: c, trust }),
    onSuccess: async ({ isNew }) => {
      setStep('done');
      await qc.invalidateQueries({ queryKey: ['me'] });
      qc.removeQueries({ queryKey: ['feed'] });
      // A short beat on the success tick, then on.
      setTimeout(() => router.replace(isNew ? `/welcome?next=${encodeURIComponent(next)}` : next), 450);
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 401) {
        setCode('');
        setWrong((n) => n + 1);
      }
    },
  });

  return { providers, codeLength, step, setStep, email, setEmail, trust, setTrust, code, setCode, wait, wrong, send, verify };
}

export type EmailSignIn = ReturnType<typeof useEmailSignIn>;
