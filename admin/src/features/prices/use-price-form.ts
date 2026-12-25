'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { put } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { describe, fromText, periodProblem, PRICE_FIELDS, toText, type PriceKey } from './fields';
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
  const problem = fields.some((f) => f.wrong) ? 'Check the marked field' : periodProblem(valueOf('freeFrom'), valueOf('freeUntil'));
  const changes = fields.filter((f) => f.changed);
  const save = useMutation({
    mutationFn: () => put('/admin/pricing', Object.fromEntries(changes.map((c) => [c.field.key, c.value]))),
    onSuccess: async () => {
      toast('Prices saved. They show on Tulio now.', { tone: 'good' });
      await qc.invalidateQueries({ queryKey: ['pricing'] });
      setTyped({});
    },
  });
  return {
    of: (key: PriceKey) => fields.find((f) => f.field.key === key)!,
    set: (key: PriceKey, text: string) => setTyped((t) => ({ ...t, [key]: text })),
    reset: () => setTyped({}),
    changes: changes.map(({ field, value }) => ({ key: field.key, label: field.label, from: describe(field, prices[field.key]), to: describe(field, value) })),
    /** Why it can't be saved, in words. */
    problem,
    save,
  };
}
