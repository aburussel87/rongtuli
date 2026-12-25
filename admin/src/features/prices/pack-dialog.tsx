'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Busy, ErrorBox, Field, Modal } from '@/components/ui';
import { del, patch, post } from '@/lib/api';
import { toPaisa } from '@/lib/format';
import { useToast } from '@/lib/toast';
import { FreeSwitch } from './free-switch';
import type { CreditPack } from './types';

/** A new pack, or changing or deleting one. Remount it (with a key) for each pack. */
export function PackDialog({ pack, onClose }: { pack?: CreditPack; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [credits, setCredits] = useState(String(pack?.credits ?? ''));
  const [price, setPrice] = useState(pack ? String(pack.priceCents / 100) : '');
  const [compare, setCompare] = useState(pack?.compareCents ? String(pack.compareCents / 100) : '');
  const [isFree, setFree] = useState(pack?.isFree ?? false);
  const [isActive, setActive] = useState(pack?.isActive ?? true);
  const done = (text: string) => () => {
    toast(text, { tone: 'good' });
    void qc.invalidateQueries({ queryKey: ['credit-packs'] });
    onClose();
  };
  const save = useMutation({
    mutationFn: () => {
      const body = { credits: Number(credits), priceCents: toPaisa(price), compareCents: compare ? toPaisa(compare) : 0, isFree };
      return pack ? patch(`/admin/credit-packs/${pack.id}`, { ...body, isActive }) : post('/admin/credit-packs', body);
    },
    onSuccess: done('Pack saved'),
  });
  const remove = useMutation({ mutationFn: () => del(`/admin/credit-packs/${pack!.id}`), onSuccess: done('Pack deleted') });
  return (
    <Modal open onClose={onClose} title={pack ? `${pack.credits} credits` : 'New credit pack'}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Credits" htmlFor="pack-credits">
            <input id="pack-credits" className="field" type="number" min={1} max={10000} required value={credits} onChange={(e) => setCredits(e.target.value)} />
          </Field>
          <Field label="Price (৳)" htmlFor="pack-price">
            <input id="pack-price" className="field" type="number" min={0} max={100000} step="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label="Compare price (৳)" htmlFor="pack-compare" hint="Crossed out beside the price">
            <input id="pack-compare" className="field" type="number" min={0} max={100000} step="0.01" placeholder="None" value={compare} onChange={(e) => setCompare(e.target.value)} />
          </Field>
          <div className="pt-6">
            <FreeSwitch label="This pack" on={isFree} onChange={setFree} />
          </div>
        </div>
        {pack && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-primary" checked={isActive} onChange={(e) => setActive(e.target.checked)} />
            On sale
          </label>
        )}
        <ErrorBox error={save.error ?? remove.error} />
        <div className="flex justify-between gap-2">
          {pack ? (
            <button type="button" className="btn btn-ghost text-bad" disabled={remove.isPending} onClick={() => remove.mutate()}>
              <Busy on={remove.isPending}>Delete</Busy>
            </button>
          ) : (
            <span />
          )}
          <button className="btn btn-primary" disabled={save.isPending}>
            <Busy on={save.isPending}>Save</Busy>
          </button>
        </div>
      </form>
    </Modal>
  );
}
