'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import Link from 'next/link';
import { Empty, Field } from '@/components/ui';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { OwnershipSteps } from '@/features/ownership/ownership-steps';
import { useToast } from '@/lib/toast';
import { CheckoutSummary } from './checkout-summary';
import { ShippingFields } from './shipping-fields';
import { useCheckout } from './use-checkout';

export function CheckoutForm() {
  const checkout = useCheckout();
  const { loading, quote, codeError, email, setEmail, ship, setShip, pay } = checkout;
  const { gate, dialog } = useAdultGate();
  const toast = useToast();

  if (loading || quote.isLoading) return <PageSkeleton />;
  if (quote.error && !codeError) {
    return <Empty title="We couldn't start checkout" body={(quote.error as Error).message} action={<Link href="/cart" className="btn btn-primary">Back to cart</Link>} />;
  }
  const q = quote.data;
  if (!q) return <PageSkeleton />;
  const owned = q.items.some((i) => i.ownership);

  return (
    <form
      className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_380px]"
      onSubmit={(e) => {
        e.preventDefault();
        if (q.needsShipping && !ship.place) return toast('Add your delivery address', { tone: 'bad' });
        gate(() => pay.mutate());
      }}
    >
      <div className="min-w-0 space-y-6">
        <h1 className="h1">Checkout</h1>
        <section className="card space-y-4 p-5">
          <h2 className="h2">Contact</h2>
          <Field label="Email for updates" htmlFor="email">
            <input id="email" type="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </Field>
        </section>

        {q.needsShipping && <ShippingFields ship={ship} setShip={setShip} />}

        {owned && <OwnershipSteps />}

        <section className="card space-y-3 p-5">
          <h2 className="h2">Payment</h2>
          <div className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
            <p className="font-bold">Test mode: no card needed</p>
            <p className="mt-0.5">This demo store doesn't take real payments. Pressing Pay places the order as if the payment succeeded. Tulio never stores card details.</p>
          </div>
        </section>
      </div>

      <CheckoutSummary q={q} checkout={checkout} />
      {dialog}
    </form>
  );
}
