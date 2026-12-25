'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { api, get, post } from '@/lib/api';
import type { Plan } from '@/features/plan/types';
import { useMe } from '@/lib/auth';
import { IMAGE_TYPES, MAX_IMAGE_MB } from '@/lib/images';
import { useToast } from '@/lib/toast';
import type { ArtworkDetail } from '@/lib/types';
import { fromArtwork, initialFields, type UploadFields } from './form-state';
import { lastSettings, rememberSettings, SIZE, validSize } from './picture-settings';
import { pictureToSend } from './shrink-picture';
import { buildListings, toRequestBody } from './request-body';

/** All state and saving for the upload page, both for new work and for editing (`?edit=<id>`). */
export function useUploadForm() {
  const params = useSearchParams();
  const editId = params.get('edit');
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const { me, loading } = useMe();
  const { gate, dialog } = useAdultGate();
  const [form, setForm] = useState<UploadFields>(initialFields);
  const [files, setFiles] = useState<File[]>([]);
  /** What buyers of the digital download get. */
  const [artworkFile, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // Editing is always possible; new work needs room on the free plan, or a paid plan.
  const plan = useQuery({ queryKey: ['plan'], queryFn: () => get<Plan>('/plan'), enabled: !!me && !editId });

  const existing = useQuery({
    queryKey: ['artwork-edit', editId],
    queryFn: () => get<ArtworkDetail>(`/artworks/${editId}`),
    enabled: !!editId,
  });
  // New work starts with the picture settings of the last upload.
  useEffect(() => {
    const last = editId ? null : lastSettings();
    if (last) setForm((f) => ({ ...f, ...last }));
  }, [editId]);
  useEffect(() => {
    if (existing.data) setForm(fromArtwork(existing.data));
  }, [existing.data]);
  useEffect(() => {
    if (!loading && !me) router.replace(`/login?next=/upload${editId ? `?edit=${editId}` : ''}`);
  }, [loading, me, router, editId]);

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const set = <K extends keyof UploadFields>(k: K, v: UploadFields[K]) => setForm((f) => ({ ...f, [k]: v }));
  const existingImages = existing.data?.images ?? [];

  const accept = (f: File) => {
    const problem = !IMAGE_TYPES.includes(f.type) ? `${f.name}: only JPG, PNG or WebP` : f.size > MAX_IMAGE_MB * 1024 * 1024 ? `${f.name} is larger than ${MAX_IMAGE_MB} MB` : null;
    if (problem) toast(problem, { tone: 'bad' });
    return !problem;
  };
  const addFiles = (list: FileList | File[]) => {
    const accepted = Array.from(list).filter(accept);
    setFiles((cur) => [...cur, ...accepted].slice(0, 8 - existingImages.length));
  };
  const setArtworkFile = (f: File) => {
    if (accept(f)) setFile(f);
  };
  const sendArtworkFile = async (id: string) => {
    if (!artworkFile || !form.digital.on) return;
    setBusy('Uploading the artwork file…');
    const fd = new FormData();
    fd.append('file', artworkFile);
    await api(`/artworks/${id}/download-file`, { method: 'POST', body: fd });
    setFile(null);
  };

  // The form is long: errors pop up, so they are seen wherever the page is scrolled.
  const fail = (e: unknown) => {
    toast((e as Error).message, { tone: 'bad' });
    setBusy(null);
  };

  async function save(publish: boolean) {
    try {
      if (!form.confirmed) throw new Error('Please confirm you made this work yourself and it is not AI-generated.');
      if (publish && files.length === 0 && existingImages.length === 0) throw new Error('Add at least one image before publishing.');
      if (!validSize(form.displaySize)) throw new Error(`The picture size must be between ${SIZE.min} and ${SIZE.max} pixels.`);
      if (publish && form.digital.on && !artworkFile && !existing.data?.hasDownloadFile) throw new Error('Add the actual artwork file under “Digital download”. Buyers get it after paying.');
      const listings = buildListings(form);
      const body = toRequestBody(form, listings);
      const run = async () => {
        // Before the change is saved: a published work can't be for download without its file.
        if (editId) await sendArtworkFile(editId);
        setBusy('Saving…');
        const art = editId
          ? await api<ArtworkDetail>(`/artworks/${editId}`, { method: 'PATCH', body })
          : await post<ArtworkDetail>('/artworks', body);
        if (files.length) {
          setBusy(`Uploading ${files.length} image${files.length > 1 ? 's' : ''}…`);
          const fd = new FormData();
          for (const f of files) fd.append('images', (await pictureToSend(f, form.displayAsIs)).blob, 'picture');
          await api(`/artworks/${art.id}/images`, { method: 'POST', body: fd });
          setFiles([]);
        }
        if (!editId) await sendArtworkFile(art.id);
        if (publish && art.status !== 'PUBLISHED') {
          setBusy('Publishing…');
          await post(`/artworks/${art.id}/publish`);
        }
        if (!editId && !form.digital.on && !form.displayAsIs) rememberSettings(form);
        await qc.invalidateQueries({ queryKey: ['artwork', art.slug] });
        qc.removeQueries({ queryKey: ['artwork-edit', art.id] });
        void qc.invalidateQueries({ queryKey: ['feed'] });
        void qc.invalidateQueries({ queryKey: ['plan'] });
        toast(publish ? 'Published! Your followers can see it now.' : 'Saved', { tone: 'good' });
        router.push(`/art/${art.slug}`);
      };
      if (listings.length > 0) gate(() => void run().catch(fail));
      else await run();
    } catch (e) {
      fail(e);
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
  return { editId, loading, plan, existing, existingImages, form, set, setForm, files, setFiles, previews, addFiles, busy, save, removeExisting, artworkFile, setArtworkFile, dialog };
}

export type UploadState = ReturnType<typeof useUploadForm>;
