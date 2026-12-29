'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from '@/components/icons';
import { BackLink, ErrorBox } from '@/components/ui';
import { get } from '@/lib/api';
import { Invoice, printInvoice } from './invoice';
import { ReceiptPaper } from './receipt-paper';
import { ReceiptPrinter } from './receipt-printer';
import type { Receipt, ReceiptKind } from './types';

export function ReceiptView({ kind, id }: { kind: ReceiptKind; id: string }) {
  const path = `/receipts/${kind}/${id}`;
  // Made new for every look: never from what this page had before.
  const q = useQuery({ queryKey: ['receipt', kind, id], queryFn: () => get<Receipt>(path), gcTime: 0, refetchOnWindowFocus: false });
  if (q.isLoading) return <PageSkeleton />;
  if (!q.data) return <ErrorBox error={q.error ?? 'Not found'} />;
  return (
    <div>
      <BackLink href="/receipts">Receipts</BackLink>
      <div className="mt-4">
        <ReceiptPrinter id={id}>
          <ReceiptPaper r={q.data} />
        </ReceiptPrinter>
      </div>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <a href={`/api${path}/pdf`} className="btn btn-primary">
          <Download size={18} /> Save as PDF
        </a>
        <button className="btn btn-soft" onClick={() => void printInvoice()}>
          <Printer size={18} /> Print
        </button>
      </div>
      <Invoice r={q.data} />
    </div>
  );
}
