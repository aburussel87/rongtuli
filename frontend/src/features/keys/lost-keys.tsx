'use client';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Busy, ErrorBox } from '@/components/ui';
import { OtpInput } from '@/features/auth/otp-input';
import { get, post } from '@/lib/api';

/** Says what is lost, then asks for a code from the member's email before new keys are made. */
export function LostKeys({ email, onCode }: { email: string; onCode: (code: string) => void }) {
  const [code, setCode] = useState('');
  const providers = useQuery({ queryKey: ['auth-providers'], queryFn: () => get<{ codeLength: number }>('/auth/providers'), staleTime: 5 * 60_000 });
  const send = useMutation({ mutationFn: () => post('/me/keys/replace-code') });
  const length = providers.data?.codeLength ?? 6;
  if (!send.isSuccess)
    return (
      <>
        <p className="text-sm text-ink-2">You can make new keys. Before you do:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-2">
          <li>Another phone or browser that still opens your originals can give you a new recovery key: Settings, then Ownership keys.</li>
          <li>With new keys, each original you own needs its own artwork key once (it starts with TA).</li>
          <li className="font-semibold text-bad">An original whose artwork key is lost too can’t be opened by anyone, ever.</li>
        </ul>
        <ErrorBox error={send.error} />
        <button type="button" className="btn btn-primary mt-5 w-full" disabled={send.isPending} onClick={() => send.mutate()}>
          <Busy on={send.isPending}>Email me a code</Busy>
        </button>
      </>
    );
  return (
    <>
      <p className="mb-4 text-sm text-ink-2">
        Enter the code we sent to <b className="break-all">{email}</b>.
      </p>
      <OtpInput length={length} value={code} onChange={setCode} onComplete={onCode} autoFocus />
      <button type="button" className="btn btn-primary mt-5 w-full" disabled={code.length !== length} onClick={() => onCode(code)}>
        Continue
      </button>
    </>
  );
}
