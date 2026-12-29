import type { Metadata } from 'next';
import { RequireLogin } from '@/features/auth/require-login';
import { ReceiptList } from '@/features/receipts/receipt-list';

export const metadata: Metadata = { title: 'Receipts' };

export default function ReceiptsPage() {
  return (
    <RequireLogin>
      <ReceiptList />
    </RequireLogin>
  );
}
