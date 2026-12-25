import { PriceTag } from '@/components/price-tag';
import { money } from '@/lib/format';
import { cost, count, percent } from '@/lib/pricing';
import { compareField, freeField, lowCompare, type ChargeField } from './fields';
import { FreeSwitch } from './free-switch';
import { PriceInput } from './price-input';
import type { PriceFormState } from './use-price-form';

const SHOW = { money, percent, credits: (n: number) => count(n, 'credit') };

/** One price: what it costs, the higher price to cross out, a Free switch, and how that looks on the site. */
export function ChargeCard({ field, form }: { field: ChargeField; form: PriceFormState }) {
  const comparing = compareField(field);
  const switching = freeField(field);
  const price = form.of(field.key);
  const compare = form.of(comparing.key);
  const free = form.of(switching.key);
  const [now, was] = [Number(price.value ?? 0), Number(compare.value ?? 0)];
  const tooLow = lowCompare(now, was);
  return (
    <div className="min-w-0 rounded-2xl p-4 ring-1 ring-line">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="min-w-0 font-semibold">{field.label}</h3>
        <FreeSwitch label={field.label} on={free.value === true} onChange={(on) => form.set(switching.key, String(on))} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <PriceInput field={{ ...field, label: 'Price' }} value={price.text} changed={price.changed} wrong={price.wrong} onChange={(v) => form.set(field.key, v)} />
        <PriceInput
          field={{ ...comparing, label: 'Compare price' }}
          value={compare.text}
          changed={compare.changed}
          wrong={compare.wrong || tooLow}
          wrongNote={tooLow ? 'Must be higher than the price' : undefined}
          placeholder="None"
          onChange={(v) => form.set(comparing.key, v)}
        />
      </div>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-2 border-t border-line pt-3 text-sm">
        <span className="text-muted">{free.changed || price.changed || compare.changed ? 'Will show as' : 'Shows as'}</span>
        <PriceTag cost={free.value ? cost(0, Math.max(now, was)) : cost(now, was)} show={SHOW[field.kind]} unit={field.unit} className="text-base font-bold" />
      </p>
    </div>
  );
}
