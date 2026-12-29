import Link from 'next/link';
import type { ReactNode } from 'react';
import { Receipt } from '@/components/icons';
import type { ReceiptKind } from './types';

export const ReceiptLink = ({ kind, id, children = 'Receipt' }: { kind: ReceiptKind; id: string; children?: ReactNode }) => (
  <Link href={`/receipts/${kind}/${id}`} className="btn btn-soft btn-sm mt-4">
    <Receipt size={16} /> {children}
  </Link>
);

export const AllReceipts = () => (
  <Link href="/receipts" className="btn btn-soft btn-sm">
    <Receipt size={16} /> Receipts
  </Link>
);
