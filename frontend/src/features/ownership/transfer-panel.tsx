'use client';
import Link from 'next/link';
import { ReceiptLink } from '@/features/receipts/receipt-link';
import { LearnLink } from '@/features/learn/learn-link';
import { useState } from 'react';
import { Check, KeyIcon } from '@/components/icons';
import { Busy } from '@/components/ui';
import { useKeyGate } from '@/features/keys/use-key-gate';
import { useToast } from '@/lib/toast';
import type { Order } from '@/lib/types';
import { AcceptOffer } from './accept-offer';
import { HandOver } from './hand-over';
import { useOpenOffer } from './use-transfer';

type Side = 'buyer' | 'seller';
const STEPS = ['Paid and held', 'Handed over', 'Accepted', 'Confirmed'];

function words(t: NonNullable<Order['transfer']>, as: Side): string {
  if (t.status === 'WAITING') {
    if (as === 'buyer') return t.buyerHasKeys ? 'The seller has been told to hand over the ownership. You see it here at once.' : 'Make your keys first, so the seller can lock the original for you.';
    return t.buyerHasKeys ? 'It’s paid. Hand over the ownership now.' : 'It’s paid. The buyer still has to make their keys. We tell you when they are ready.';
  }
  if (t.status === 'OFFERED') {
    if (t.sendAgain) return as === 'buyer' ? 'You have new keys, so the seller has to hand it over once more. They have been told.' : 'The buyer has new keys. Hand it over once more.';
    return as === 'buyer' ? 'The original is here, locked for you. Look at it, then accept it.' : 'You handed it over. The buyer looks at it and accepts it.';
  }
  if (t.status === 'ACCEPTED') return as === 'buyer' ? 'You own the original. Only your key opens it.' : 'The buyer owns the original now. Your key no longer opens it.';
  if (t.status === 'RETURNED') return as === 'buyer' ? 'You got your money back, so the seller owns it again.' : 'The sale was refunded. You own it again and your key works.';
  return 'The sale was cancelled. The seller still owns it.';
}

/** What the panel shows of the order or commission it belongs to. */
interface Sale {
  title: string;
  /** The buyer's. */
  username?: string;
  /** The small copy the buyer saw. */
  picture: string | null;
  confirmed: boolean;
  /** A case is open: nothing moves. */
  blocked: boolean;
  /** Where the new owner opens it. */
  href?: string;
}

/** Where the ownership is, on the order's or commission's page, and the one thing to do next. */
export function TransferPanel({ transfer: t, sale, as, onProblem }: { transfer: NonNullable<Order['transfer']>; sale: Sale; as: Side; onProblem: () => void }) {
  const toast = useToast();
  const { withKeys, dialog } = useKeyGate();
  const [giving, setGiving] = useState(false);
  const offer = useOpenOffer();
  const step = t.status === 'ACCEPTED' ? (sale.confirmed ? 3 : 2) : t.status === 'OFFERED' ? 1 : t.status === 'WAITING' ? 0 : -1;
  const close = () => offer.reset();
  const open = () => void withKeys((keys) => offer.mutate({ keys, id: t.id }, { onError: (e) => toast(e.message, { tone: 'bad' }) }));
  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 font-bold">
        <KeyIcon size={20} className="text-primary" /> Ownership
      </h2>
      {step >= 0 && (
        <ol className="mt-4 flex gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className="min-w-0 flex-1">
              <div className={`h-1.5 rounded-full transition-colors duration-500 ${i <= step ? 'bg-primary' : 'bg-surface-2'}`} />
              <p className={`mt-1.5 text-xs ${i === step ? 'font-bold' : 'text-muted'}`}>{s}</p>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-3 text-sm text-ink-2" aria-live="polite">
        {words(t, as)} <LearnLink about="ownership" />
      </p>
      {!sale.blocked && (
        <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
          {as === 'buyer' && t.status === 'WAITING' && !t.buyerHasKeys && (
            <button className="btn btn-primary" onClick={() => void withKeys(() => toast('You’re ready. The seller has been told.', { tone: 'good' }))}>
              Make my keys
            </button>
          )}
          {as === 'seller' && ((t.status === 'WAITING' && t.buyerHasKeys) || t.sendAgain) && (
            <button className="btn btn-primary" onClick={() => setGiving(true)}>
              Transfer ownership
            </button>
          )}
          {as === 'buyer' && t.status === 'OFFERED' && !t.sendAgain && (
            <button className="btn btn-primary" disabled={offer.isPending} onClick={open}>
              <Busy on={offer.isPending} label="Opening it on this device…">
                Look at it
              </Busy>
            </button>
          )}
          {as === 'buyer' && t.status === 'ACCEPTED' && sale.href && (
            <Link href={sale.href} className="btn btn-soft">
              <Check size={16} /> Open your original
            </Link>
          )}
        </div>
      )}
      {giving && <HandOver artwork={{ id: t.artworkId, title: sale.title }} username={sale.username} onClose={() => setGiving(false)} />}
      {offer.data && (
        <AcceptOffer
          offer={offer.data}
          visible={sale.picture}
          onClose={close}
          onProblem={() => {
            close();
            onProblem();
          }}
        />
      )}
      {dialog}
      {t.acceptedAt && <ReceiptLink kind="transfer" id={t.id}>Ownership receipt</ReceiptLink>}
    </section>
  );
}
