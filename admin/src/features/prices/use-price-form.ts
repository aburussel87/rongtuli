'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { put } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { compareProblem, describe, fromText, periodProblem, PRICE_FIELDS, toBody, toText, valueIn, type PriceKey } from './fields';
import type { AdminPricing } from './types';

/** Keeps only what was changed, so a price someone else saves meanwhile isn't written back. */
export function usePriceForm(prices: AdminPricing) {
  const qc = useQueryClient();
  const toast = useToast();
  const [typed, setTyped] = useState<Partial<Record<PriceKey, string>>>({});

  const fields = PRICE_FIELDS.map((field) => {
    const was = toText(field, prices);
    const text = typed[field.key] ?? was;
    const value = fromText(field, text);
    return { field, text, value, wrong: value === undefined, changed: value !== fromText(field, was) };
  });
  const valueOf = (key: PriceKey) => fields.find((f) => f.field.key === key)!.value;
  const problem = fields.some((f) => f.wrong) ? 'Check the marked field' : (periodProblem(valueOf('freeFrom'), valueOf('freeUntil')) ?? compareProblem(valueOf));
  const changes = fields.filter((f) => f.changed);
  const save = useMutation({
    mutationFn: () => put('/admin/pricing', toBody(changes.map((c) => ({ key: c.field.key, value: c.value })))),
    onSuccess: async () => {
      toast('Prices saved. Open pages change now, the help and rules pages within a minute.', { tone: 'good' });
      await qc.invalidateQueries({ queryKey: ['pricing'] });
      setTyped({});
    },
  });
  return {
    of: (key: PriceKey) => fields.find((f) => f.field.key === key)!,
    set: (key: PriceKey, text: string) => setTyped((t) => ({ ...t, [key]: text })),
    reset: () => setTyped({}),
    changes: changes.map(({ field, value }) => ({ key: field.key, label: field.label, from: describe(field, valueIn(prices, field.key)), to: describe(field, value) })),
    /** Why it can't be saved, in words. */
    problem,
    save,
  };
}

export type PriceFormState = ReturnType<typeof usePriceForm>;
