'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAdultGate } from '@/features/auth/use-adult-gate';
import { useMyPlaces } from '@/features/address/use-places';
import { useKeyGate } from '@/features/keys/use-key-gate';
import { api, get, post, upload } from '@/lib/api';
import type { Plan } from '@/features/plan/types';
import { useMe } from '@/lib/auth';
import { IMAGE_TYPES, MAX_IMAGE_MB, MAX_SUPPORTING } from '@/lib/images';
import { useToast } from '@/lib/toast';
import type { ArtworkDetail } from '@/lib/types';
import { useArtworkCheck } from '@/lib/site-settings';
import type { AccountKeys } from '@/lib/vault/account-keys';
import type { Bytes } from '@/lib/vault/bytes';
import { sendOriginal } from '@/features/keys/send-original';
import type { Origin } from './steps/how-made';
import { fromArtwork, initialFields, type UploadFields } from './form-state';
import { lastSettings, rememberSettings, SIZE, validSize } from './picture-settings';
import { LOCKED_SIZE, pictureToSend } from './shrink-picture';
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
  const keyGate = useKeyGate();
  const [form, setForm] = useState<UploadFields>(initialFields);
  const [files, setFiles] = useState<File[]>([]);
  /** The full-size file of digital work. It is locked on this device before it is sent. */
  const [artworkFile, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  /** New work starts with the questions about how it was made. */
  const [asking, setAsking] = useState(!editId);
  const [answered, setAnswered] = useState(!!editId);
  /** How ownership of digital work goes: shown once its artist said it is digital. */
  const [explaining, setExplaining] = useState(false);
  const answer = (origin: Origin) => {
    setAnswered(true);
    const digital = origin.madeHow === 'DIGITAL_BY_ME';
    // Hard copies are delivered and digital work changes owner: each has its own ways to sell.
    // Prints are only for digital work: a piece made by hand is sold as the original.
    setForm((f) => ({
      ...f,
      ...origin,
      ...(digital ? { original: { ...f.original, on: false } } : { digital: { ...f.digital, on: false }, prints: { ...f.prints, on: f.prints.on && f.madeHow === 'BY_HAND' } }),
    }));
    setAsking(false);
    if (digital && !editId) setExplaining(true);
  };
  /** Stored already: trying again after a failed picture must not make a second artwork. */
  const saved = useRef(editId);
  /** The key of the original that was just locked, until its artist has written it down. */
  const [artworkKey, setArtworkKey] = useState<{ written: string; next?: string } | null>(null);

  // Editing is always possible; new work needs room on the free plan, or a paid plan.
  // New work is sent from where the last one was.
  const places = useMyPlaces(!!me && !editId);
  useEffect(() => {
    const from = places.data?.from;
    if (from) setForm((f) => (f.shipsFromPlace ? f : { ...f, shipsFromPlace: from }));
  }, [places.data]);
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
  /** Stored pictures after a change made here. The rest of the form stays as it was typed. */
  const [changedImages, setChangedImages] = useState<ArtworkDetail['images'] | null>(null);
  const existingImages = changedImages ?? existing.data?.images ?? [];
  const room = Math.max(0, 1 + MAX_SUPPORTING - existingImages.length - files.length);

  const accept = (f: File) => {
    const problem = !IMAGE_TYPES.includes(f.type) ? `${f.name}: only JPG, PNG or WebP` : f.size > MAX_IMAGE_MB * 1024 * 1024 ? `${f.name} is larger than ${MAX_IMAGE_MB} MB` : null;
    if (problem) toast(problem, { tone: 'bad' });
    return !problem;
  };
  const addFiles = (list: FileList | File[]) => {
    const accepted = Array.from(list).filter(accept);
    if (accepted.length > room) toast(`An artwork has one main picture and up to ${MAX_SUPPORTING} supporting pictures.`, { tone: 'bad' });
    setFiles((cur) => [...cur, ...accepted.slice(0, room)]);
  };
  const setArtworkFile = (f: File) => {
    if (accept(f)) setFile(f);
  };
  /** Digital work has a locked original. What was published before there were any stays as it was. */
  const digital = form.madeHow === 'DIGITAL_BY_ME';
  const locked = !!existing.data?.original || !!artworkFile || (digital && !existing.data?.publishedAt);
  const lockAndSend = async (id: string, keys: AccountKeys): Promise<string | null> => {
    if (!artworkFile) return null;
    const written = await sendOriginal(id, keys, artworkFile, setBusy);
    setFile(null);
    return written;
  };

  // The form is long: errors pop up, so they are seen wherever the page is scrolled.
  const fail = (e: unknown) => {
    toast((e as Error).message, { tone: 'bad' });
    setBusy(null);
  };

  async function save(publish: boolean) {
    try {
      if (publish && files.length === 0 && existingImages.length === 0) throw new Error('Add at least one image before publishing.');
      if (!validSize(form.displaySize)) throw new Error(`The picture size must be between ${SIZE.min} and ${SIZE.max} pixels.`);
      if (publish && (locked || form.digital.on) && !artworkFile && !existing.data?.original && !existing.data?.hasDownloadFile) throw new Error('Add the original file under “Your original, locked”.');
      const listings = buildListings(form);
      const body = toRequestBody(form, listings);
      const send = async (keys: AccountKeys | null) => {
        let written: string | null = null;
        const lock = async (id: string) => {
          if (!keys) return;
          written = await lockAndSend(id, keys);
          // Also when something goes wrong after this: the original is stored with this key.
          if (written) setArtworkKey({ written });
        };
        // Before the change is saved: a published work can't be for sale without its file.
        const known = saved.current;
        if (known) await lock(known);
        setBusy('Saving…');
        let art = known
          ? await api<ArtworkDetail>(`/artworks/${known}`, { method: 'PATCH', body })
          : await post<ArtworkDetail>('/artworks', body);
        saved.current = art.id;
        // Before the pictures: those of locked work are kept smaller.
        if (!known) await lock(art.id);
        if (files.length) {
          setBusy(`Uploading ${files.length} image${files.length > 1 ? 's' : ''}…`);
          const fd = new FormData();
          for (const f of files) fd.append('images', (await pictureToSend(f, form.displayAsIs, locked ? LOCKED_SIZE : undefined)).blob, 'picture');
          art = await api<ArtworkDetail>(`/artworks/${art.id}/images`, { method: 'POST', body: fd });
          setFiles([]);
          setChangedImages(art.images);
        }
        if (publish && art.status === 'DRAFT') {
          setBusy('Publishing…');
          art = await post<ArtworkDetail>(`/artworks/${art.id}/publish`);
        }
        if (!editId && !locked && !form.displayAsIs) rememberSettings(form);
        await qc.invalidateQueries({ queryKey: ['artwork', art.slug] });
        qc.removeQueries({ queryKey: ['artwork-edit', art.id] });
        void qc.invalidateQueries({ queryKey: ['feed'] });
        void qc.invalidateQueries({ queryKey: ['my-artworks'] });
        void qc.invalidateQueries({ queryKey: ['plan'] });
        // Published now, or sent for a check: a page of its own shows how it goes.
        const sent = publish && art.status !== existing.data?.status;
        const next = sent ? `/upload/sent/${art.slug}` : `/art/${art.slug}`;
        if (!sent) toast('Saved', { tone: 'good' });
        if (written) setArtworkKey({ written, next });
        else router.push(next);
      };
      const run = () => {
        if (artworkFile) void keyGate.withKeys((keys) => void send(keys).catch(fail));
        else void send(null).catch(fail);
      };
      if (listings.length > 0) gate(run);
      else run();
    } catch (e) {
      fail(e);
    }
  }

  const [changingImage, setChangingImage] = useState(false);
  const changeStored = async (change: (path: string) => Promise<ArtworkDetail>, imageId: string) => {
    setChangingImage(true);
    try {
      const art = await change(`/artworks/${saved.current}/images/${imageId}`);
      setChangedImages(art.images);
      void qc.invalidateQueries({ queryKey: ['artwork-edit', art.id], refetchType: 'none' });
      void qc.invalidateQueries({ queryKey: ['artwork', art.slug] });
      void qc.invalidateQueries({ queryKey: ['my-artworks'] });
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    }
    setChangingImage(false);
  };
  const removeExisting = (imageId: string) => changeStored((path) => api<ArtworkDetail>(path, { method: 'DELETE' }), imageId);
  const makeStoredMain = (imageId: string) => changeStored((path) => post<ArtworkDetail>(`${path}/cover`), imageId);
  /** Public, or on its way there. */
  const sent = existing.data?.status === 'PUBLISHED' || existing.data?.status === 'PENDING';
  const checked = !!existing.data?.approvedAt;
  const mode = useArtworkCheck();
  /** Who looks at it before it is public. Whoever was turned down before is checked by our team. */
  const check = form.aiGenerated || (checked && files.length === 0) ? 'AUTO' : existing.data?.reviewNote ? 'STAFF' : mode;
  const keySaved = () => {
    const next = artworkKey?.next;
    setArtworkKey(null);
    if (next) router.push(next);
  };
  return { digital, locked, explaining, setExplaining, artworkKey, keySaved, keyGate, asking, setAsking, answer, answered, sent, checked, check, editId, loading, plan, existing, existingImages, form, set, setForm, files, setFiles, previews, addFiles, room, busy, save, removeExisting, makeStoredMain, changingImage, artworkFile, setArtworkFile, dialog };
}

export type UploadState = ReturnType<typeof useUploadForm>;
