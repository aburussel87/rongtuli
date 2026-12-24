'use client';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Busy, ErrorBox, Modal } from '@/components/ui';
import { post } from '@/lib/api';
import { useLogout } from '@/lib/auth';
import { SettingsSection } from './settings-section';

export function CloseAccountSection() {
  const logout = useLogout();
  const [closing, setClosing] = useState(false);
  const close = useMutation({
    mutationFn: () => post('/me/close-account'),
    onSuccess: async () => {
      await logout().catch(() => undefined);
    },
  });
  return (
    <>
      <SettingsSection title="Close account">
        <button className="btn btn-ghost text-bad" onClick={() => setClosing(true)}>
          Close my account
        </button>
      </SettingsSection>

      <Modal open={closing} onClose={() => setClosing(false)} title="Close your account?">
        <p className="text-sm text-ink-2">
          Your profile and artworks will be hidden and you'll be signed out. Finish or cancel open orders and commissions first. Records we must keep for tax and disputes are retained as described in the{' '}
          <Link href="/legal/privacy" className="link">
            privacy policy
          </Link>
          .
        </p>
        <ErrorBox error={close.error} />
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => setClosing(false)}>
            Keep my account
          </button>
          <button className="btn btn-danger" disabled={close.isPending} onClick={() => close.mutate()}>
            <Busy on={close.isPending}>
              Close account
            </Busy>
          </button>
        </div>
      </Modal>
    </>
  );
}
