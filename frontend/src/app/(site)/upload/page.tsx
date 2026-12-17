'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useAdultGate } from '@/components/actions';
import { Plus, Trash, Upload as UploadIcon } from '@/components/icons';
import { ErrorBox, Field, PageLoader } from '@/components/ui';
import { api, get, post } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { CATEGORY_LABEL, dollarsToCents } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { ArtworkDetail, ListingType } from '@/lib/types';

const MAX_MB = 25;
const MEDIUMS = ['Gouache', 'Watercolour', 'Oil', 'Acrylic', 'Ink', 'Pencil', 'Charcoal', 'Risograph', 'Screen print', 'Linocut', 'Digital', 'Pixel art', 'Mixed media', 'Collage', 'Ceramic'];

interface PrintRow {
  id?: string;
  name: string;
  details: string;
  price: string;
  shipping: string;
  edition: string;
}

interface FormState {
  title: string;
  description: string;
  category: string;
  medium: string;
  size: string;
  year: string;
  tags: string;
  madeHow: 'BY_HAND' | 'DIGITAL_BY_ME';
  confirmed: boolean;
  original: { on: boolean; id?: string; price: string; shipping: string; returnDays: string };
  prints: { on: boolean; rows: PrintRow[] };
  digital: { on: boolean; id?: string; price: string; commercial: boolean };
  licence: 'PERSONAL' | 'COMMERCIAL_ON_REQUEST' | 'COMMERCIAL';
  shipsFrom: string;
  shippingDays: string;
  allowComments: boolean;
  isMature: boolean;
}

const emptyPrint = (): PrintRow => ({ name: 'Giclée print, A3', details: 'Cotton rag paper · signed', price: '', shipping: '', edition: '50' });
const toDollars = (c: number | null | undefined) => (c === null || c === undefined ? '' : String(c / 100));

function initial(): FormState {
  return {
    title: '',
    description: '',
    category: 'PAINTING',
    medium: '',
    size: '',
    year: String(new Date().getFullYear()),
    tags: '',
    madeHow: 'BY_HAND',
    confirmed: false,
    original: { on: false, price: '', shipping: '', returnDays: '' },
    prints: { on: false, rows: [emptyPrint()] },
    digital: { on: false, price: '', commercial: false },
    licence: 'PERSONAL',
    shipsFrom: '',
    shippingDays: '',
    allowComments: true,
    isMature: false,
  };
}

function fromArtwork(a: ArtworkDetail): FormState {
  const original = a.listings.find((l) => l.type === 'ORIGINAL');
  const digital = a.listings.find((l) => l.type === 'DIGITAL');
  const prints = a.listings.filter((l) => l.type === 'PRINT');
  return {
    title: a.title,
    description: a.description ?? '',
    category: a.category,
    medium: a.medium,
    size: a.size ?? '',
    year: a.year ? String(a.year) : '',
    tags: a.tags.join(', '),
    madeHow: a.madeHow,
    confirmed: true,
    original: { on: !!original, id: original?.id, price: toDollars(original?.priceCents), shipping: toDollars(original?.shippingCents), returnDays: original?.returnDays ? String(original.returnDays) : '' },
    prints: {
      on: prints.length > 0,
      rows: prints.length
        ? prints.map((p) => ({ id: p.id, name: p.name, details: p.details ?? '', price: toDollars(p.priceCents), shipping: toDollars(p.shippingCents), edition: p.editionSize ? String(p.editionSize) : '' }))
        : [emptyPrint()],
    },
    digital: { on: !!digital, id: digital?.id, price: toDollars(digital?.priceCents), commercial: digital?.commercialLicence ?? false },
    licence: a.licence,
    shipsFrom: a.shipsFrom ?? '',
    shippingDays: a.shippingDays ?? '',
    allowComments: a.allowComments,
    isMature: a.isMature,
  };
}

function SaleRow({ on, onToggle, title, children }: { on: boolean; onToggle: (v: boolean) => void; title: string; children?: React.ReactNode }) {
  return (
    <div className={`rounded-2xl p-4 shadow-[var(--shadow-soft)] transition ${on ? 'bg-primary-soft/70' : 'bg-surface'}`}>
      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" className="h-4 w-4 accent-primary" checked={on} onChange={(e) => onToggle(e.target.checked)} />
        <span className="text-sm font-bold">{title}</span>
      </label>
      {on && <div className="mt-3">{children}</div>}
    </div>
  );
}

function UploadForm() {
  const params = useSearchParams();
  const editId = params.get('edit');
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const { me, loading } = useMe();
  const { gate, dialog } = useAdultGate();
  const fileInput = useRef<HTMLInputElement>(null);
  const downloadInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<FormState>(initial);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  const existing = useQuery({
    queryKey: ['artwork-edit', editId],
    queryFn: () => get<ArtworkDetail>(`/artworks/${editId}`),
    enabled: !!editId,
  });
  useEffect(() => {
    if (existing.data) setForm(fromArtwork(existing.data));
  }, [existing.data]);
  useEffect(() => {
    if (!loading && !me) router.replace(`/login?next=/upload${editId ? `?edit=${editId}` : ''}`);
  }, [loading, me, router, editId]);

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));
  const existingImages = existing.data?.images ?? [];

  const addFiles = (list: FileList | File[]) => {
    const accepted: File[] = [];
    for (const f of Array.from(list)) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
        toast(`${f.name}: only JPG, PNG or WebP`, { tone: 'bad' });
      } else if (f.size > MAX_MB * 1024 * 1024) {
        toast(`${f.name} is larger than ${MAX_MB} MB`, { tone: 'bad' });
      } else accepted.push(f);
    }
    setFiles((cur) => [...cur, ...accepted].slice(0, 8 - existingImages.length));
  };

  function buildListings() {
    const listings: Record<string, unknown>[] = [];
    const need = (v: string | undefined, label: string) => {
      const c = dollarsToCents(v ?? '');
      if (c === undefined || c < 100) throw new Error(`Enter a price of at least $1 for ${label}`);
      return c;
    };
    if (form.original.on) {
      listings.push({
        ...(form.original.id ? { id: form.original.id } : {}),
        type: 'ORIGINAL' as ListingType,
        name: 'Original, 1 of 1',
        details: form.size ? `${form.size} · 1 of 1` : '1 of 1',
        priceCents: need(form.original.price, 'the original'),
        shippingCents: dollarsToCents(form.original.shipping) ?? 0,
        ...(form.original.returnDays ? { returnDays: Number(form.original.returnDays) } : {}),
      });
    }
    if (form.prints.on) {
      for (const r of form.prints.rows) {
        if (!r.name.trim()) throw new Error('Give each print size a name, e.g. “Giclée print, A3”');
        listings.push({
          ...(r.id ? { id: r.id } : {}),
          type: 'PRINT',
          name: r.name.trim(),
          details: r.details.trim() || undefined,
          priceCents: need(r.price, r.name),
          shippingCents: dollarsToCents(r.shipping) ?? 0,
          ...(r.edition ? { editionSize: Number(r.edition) } : {}),
        });
      }
    }
    if (form.digital.on) {
      listings.push({
        ...(form.digital.id ? { id: form.digital.id } : {}),
        type: 'DIGITAL',
        name: 'Digital download',
        details: form.digital.commercial ? 'Full-size file · commercial licence' : 'Full-size file · personal use',
        priceCents: need(form.digital.price, 'the digital download'),
        commercialLicence: form.digital.commercial,
      });
    }
    return listings;
  }

  async function save(publish: boolean) {
    setError(null);
    try {
      if (!form.confirmed) throw new Error('Please confirm you made this work yourself and it is not AI-generated.');
      if (publish && files.length === 0 && existingImages.length === 0) throw new Error('Add at least one image before publishing.');
      const listings = buildListings();
      const body = {
        title: form.title,
        description: form.description || undefined,
        category: form.category,
        medium: form.medium,
        size: form.size || undefined,
        year: form.year ? Number(form.year) : undefined,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
        madeHow: form.madeHow,
        humanMadeConfirmed: true,
        licence: form.licence,
        shipsFrom: form.shipsFrom || undefined,
        shippingDays: form.shippingDays || undefined,
        allowComments: form.allowComments,
        isMature: form.isMature,
        listings,
      };
      const run = async () => {
        setBusy('Saving…');
        const art = editId
          ? await api<ArtworkDetail>(`/artworks/${editId}`, { method: 'PATCH', body })
          : await post<ArtworkDetail>('/artworks', body);
        if (files.length) {
          setBusy(`Uploading ${files.length} image${files.length > 1 ? 's' : ''}…`);
          const fd = new FormData();
          files.forEach((f) => fd.append('images', f));
          await api(`/artworks/${art.id}/images`, { method: 'POST', body: fd });
          setFiles([]);
        }
        if (publish && art.status !== 'PUBLISHED') {
          setBusy('Publishing…');
          await post(`/artworks/${art.id}/publish`);
        }
        await qc.invalidateQueries({ queryKey: ['artwork', art.slug] });
        void qc.invalidateQueries({ queryKey: ['feed'] });
        toast(publish ? 'Published! Your followers can see it now.' : 'Saved', { tone: 'good' });
        router.push(`/art/${art.slug}`);
      };
      if (listings.length > 0) gate(() => void run().catch((e) => { setError(e); setBusy(null); }));
      else await run();
    } catch (e) {
      setError(e);
      setBusy(null);
      // Draft was created but a later step failed: continue in edit mode so nothing is lost.
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  const removeExisting = async (imageId: string) => {
    try {
      await api(`/artworks/${editId}/images/${imageId}`, { method: 'DELETE' });
      void existing.refetch();
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    }
  };
  const uploadDownloadFile = async (f: File) => {
    const fd = new FormData();
    fd.append('file', f);
    try {
      await api(`/artworks/${editId}/download-file`, { method: 'POST', body: fd });
      toast('Full-size file uploaded', { tone: 'good' });
      void existing.refetch();
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    }
  };

  if (loading || (editId && existing.isLoading)) return <PageLoader />;
  if (editId && existing.data && !existing.data.isOwner) return <p>You can only edit your own work.</p>;

  return (
    <div>
      <h1 className="h1">{editId ? 'Edit artwork' : 'Upload art'}</h1>
      <p className="mt-1 text-sm text-muted">Post it to your followers, and choose whether it's also for sale.</p>
      <div className="mt-4">
        <ErrorBox error={error} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="min-w-0">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            className={`flex aspect-[4/5] max-h-[560px] w-full flex-col items-center justify-center rounded-[1.75rem] bg-surface-2 p-6 text-center shadow-[var(--shadow-inset)] transition ${dragging ? 'ring-2 ring-primary' : ''}`}
          >
            {previews[0] || existingImages[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={existingImages[0]?.url ?? previews[0]} alt="" className="max-h-full max-w-full rounded-2xl object-contain" />
            ) : (
              <>
                <UploadIcon size={30} className="text-primary" />
                <p className="mt-3 font-bold">Drag images here</p>
                <p className="mt-1 max-w-xs text-sm text-muted">JPG, PNG or WebP up to {MAX_MB} MB each. Add detail shots and a photo of the piece in a room.</p>
              </>
            )}
            <button type="button" className="btn btn-soft btn-sm mt-4" onClick={() => fileInput.current?.click()}>
              Choose files
            </button>
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => e.target.files && addFiles(e.target.files)} />
          </div>
          <div className="mt-3 flex flex-wrap gap-3">
            {existingImages.map((img, i) => (
              <div key={img.id} className="group relative h-20 w-20 overflow-hidden rounded-2xl shadow-[var(--shadow-soft)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt="" className="h-full w-full object-cover" />
                {i === 0 && <span className="pill absolute bottom-1 left-1 h-5 bg-white/90 px-2 text-[10px] text-ink">Cover</span>}
                <button type="button" onClick={() => removeExisting(img.id)} className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-bad" aria-label="Remove image">
                  <Trash size={14} />
                </button>
              </div>
            ))}
            {previews.map((src, i) => (
              <div key={src} className="relative h-20 w-20 overflow-hidden rounded-2xl ring-2 ring-primary/50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-full w-full object-cover" />
                <button type="button" onClick={() => setFiles((f) => f.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-bad" aria-label="Remove image">
                  <Trash size={14} />
                </button>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">
            Paid downloads show a smaller, watermarked preview. The full-size file is only released after purchase. Photos are re-encoded and location data is removed.
          </p>
          {editId && form.digital.on && (
            <div className="mt-4 rounded-2xl bg-surface p-4 text-sm shadow-[var(--shadow-soft)]">
              <p className="font-bold">Full-size download file</p>
              <p className="text-muted">{existing.data?.hasDownloadFile ? 'Uploaded. Buyers get this file after paying.' : 'Not uploaded yet: needed before you can publish.'}</p>
              <button type="button" className="btn btn-soft btn-sm mt-2" onClick={() => downloadInput.current?.click()}>
                {existing.data?.hasDownloadFile ? 'Replace file' : 'Upload file'}
              </button>
              <input ref={downloadInput} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files?.[0] && uploadDownloadFile(e.target.files[0])} />
            </div>
          )}
        </div>

        <form
          className="min-w-0 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save(true);
          }}
        >
          <Field label="Title" htmlFor="title">
            <input id="title" className="field" required minLength={2} maxLength={120} value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Dusk Over the Salt Flats" />
          </Field>
          <Field label="Description" htmlFor="description">
            <textarea id="description" className="field" rows={4} maxLength={2000} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="What went into it?" />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Medium" htmlFor="medium">
              <input id="medium" className="field" list="mediums" required minLength={2} maxLength={60} value={form.medium} onChange={(e) => set('medium', e.target.value)} placeholder="Gouache on panel" />
              <datalist id="mediums">
                {MEDIUMS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </Field>
            <Field label="Size" htmlFor="size">
              <input id="size" className="field" maxLength={60} value={form.size} onChange={(e) => set('size', e.target.value)} placeholder="40 × 30 cm" />
            </Field>
            <Field label="Category" htmlFor="category">
              <select id="category" className="field" value={form.category} onChange={(e) => set('category', e.target.value)}>
                {Object.entries(CATEGORY_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Year" htmlFor="year">
              <input id="year" className="field" inputMode="numeric" pattern="\d{4}" value={form.year} onChange={(e) => set('year', e.target.value)} />
            </Field>
          </div>
          <Field label="Tags" htmlFor="tags" hint="Separate with commas. Up to 12.">
            <input id="tags" className="field" value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="landscape, dusk, gouache" />
          </Field>
          <Field label="How was it made?" htmlFor="madeHow">
            <select id="madeHow" className="field" value={form.madeHow} onChange={(e) => set('madeHow', e.target.value as FormState['madeHow'])}>
              <option value="BY_HAND">Made by hand</option>
              <option value="DIGITAL_BY_ME">Made digitally, by me</option>
            </select>
          </Field>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={form.confirmed} onChange={(e) => set('confirmed', e.target.checked)} />
            <span>
              I confirm I made this work myself. It is not AI-generated, and I can share process files if asked.{' '}
              <Link href="/legal/ai" className="link" target="_blank">
                AI policy
              </Link>
            </span>
          </label>

          <h2 className="pt-2 text-sm font-bold">Offer for sale</h2>
          <SaleRow title="Original, 1 of 1" on={form.original.on} onToggle={(v) => set('original', { ...form.original, on: v })}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Price (USD)">
                <input className="field" inputMode="decimal" value={form.original.price} onChange={(e) => set('original', { ...form.original, price: e.target.value })} placeholder="340" />
              </Field>
              <Field label="Shipping (USD)">
                <input className="field" inputMode="decimal" value={form.original.shipping} onChange={(e) => set('original', { ...form.original, shipping: e.target.value })} placeholder="38" />
              </Field>
              <Field label="Returns (days)" hint="Blank = no change-of-mind returns">
                <input className="field" inputMode="numeric" value={form.original.returnDays} onChange={(e) => set('original', { ...form.original, returnDays: e.target.value })} placeholder="14" />
              </Field>
            </div>
          </SaleRow>
          <SaleRow title="Prints" on={form.prints.on} onToggle={(v) => set('prints', { ...form.prints, on: v })}>
            <div className="space-y-3">
              {form.prints.rows.map((r, i) => {
                const upd = (patch: Partial<PrintRow>) =>
                  set('prints', { ...form.prints, rows: form.prints.rows.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                return (
                  <div key={i} className="grid grid-cols-2 gap-3 rounded-2xl bg-surface p-3 sm:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]">
                    <div className="col-span-2 min-w-0 sm:col-span-1">
                      <label className="label">Size / paper</label>
                      <input className="field" value={r.name} onChange={(e) => upd({ name: e.target.value })} />
                    </div>
                    <div className="min-w-0">
                      <label className="label">Price</label>
                      <input className="field" inputMode="decimal" value={r.price} onChange={(e) => upd({ price: e.target.value })} placeholder="45" />
                    </div>
                    <div className="min-w-0">
                      <label className="label">Shipping</label>
                      <input className="field" inputMode="decimal" value={r.shipping} onChange={(e) => upd({ shipping: e.target.value })} placeholder="9" />
                    </div>
                    <div className="min-w-0">
                      <label className="label">Edition</label>
                      <input className="field" inputMode="numeric" value={r.edition} onChange={(e) => upd({ edition: e.target.value })} placeholder="50" />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-bad"
                        disabled={form.prints.rows.length === 1}
                        onClick={() => set('prints', { ...form.prints, rows: form.prints.rows.filter((_, j) => j !== i) })}
                        aria-label="Remove print size"
                      >
                        <Trash size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
              {form.prints.rows.length < 4 && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => set('prints', { ...form.prints, rows: [...form.prints.rows, { ...emptyPrint(), name: 'Giclée print, A2' }] })}>
                  <Plus size={16} /> Add a size
                </button>
              )}
            </div>
          </SaleRow>
          <SaleRow title="Digital download" on={form.digital.on} onToggle={(v) => set('digital', { ...form.digital, on: v })}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Price (USD)">
                <input className="field" inputMode="decimal" value={form.digital.price} onChange={(e) => set('digital', { ...form.digital, price: e.target.value })} placeholder="12" />
              </Field>
              <label className="flex items-center gap-3 self-end pb-3 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-primary" checked={form.digital.commercial} onChange={(e) => set('digital', { ...form.digital, commercial: e.target.checked })} />
                Include a commercial licence
              </label>
            </div>
            {!editId && <p className="hint">Your first image is kept privately as the full-size file; buyers see a watermarked preview.</p>}
          </SaleRow>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Licence" htmlFor="licence">
              <select id="licence" className="field" value={form.licence} onChange={(e) => set('licence', e.target.value as FormState['licence'])}>
                <option value="PERSONAL">Personal use only</option>
                <option value="COMMERCIAL_ON_REQUEST">Commercial use on request</option>
                <option value="COMMERCIAL">Personal and commercial use</option>
              </select>
            </Field>
            <Field label="Ships from" htmlFor="shipsFrom">
              <input id="shipsFrom" className="field" maxLength={80} value={form.shipsFrom} onChange={(e) => set('shipsFrom', e.target.value)} placeholder="Lagos, Nigeria" />
            </Field>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={form.allowComments} onChange={(e) => set('allowComments', e.target.checked)} />
              Allow comments
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={form.isMature} onChange={(e) => set('isMature', e.target.checked)} />
              Mark as mature (hidden by default)
            </label>
          </div>

          <div className="flex gap-3 pt-2">
            <button className="btn btn-primary h-12 min-w-0 flex-1 text-base" disabled={!!busy}>
              {busy ?? (existing.data?.status === 'PUBLISHED' ? 'Save changes' : 'Publish')}
            </button>
            {existing.data?.status !== 'PUBLISHED' && (
              <button type="button" className="btn btn-soft h-12" disabled={!!busy} onClick={() => void save(false)}>
                Save draft
              </button>
            )}
          </div>
        </form>
      </div>
      {dialog}
    </div>
  );
}

export default function UploadPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <UploadForm />
    </Suspense>
  );
}
