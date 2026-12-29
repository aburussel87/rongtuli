'use client';
import { useParams } from 'next/navigation';
import { RequireLogin } from '@/features/auth/require-login';
import { ReceiptView } from '@/features/receipts/receipt-view';
import type { ReceiptKind } from '@/features/receipts/types';

export default function ReceiptPage() {
  const { kind, id } = useParams<{ kind: ReceiptKind; id: string }>();
  return (
    <RequireLogin>
      <ReceiptView kind={kind} id={id} />
    </RequireLogin>
  );
}
