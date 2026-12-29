'use client';
import { useEffect, useState } from 'react';
import { blob } from '@/lib/api';
import { settingsOf, validSize, type PictureSettings } from './picture-settings';
import { pictureToSend } from './shrink-picture';
import type { UploadState } from './use-upload-form';

/** A picture just chosen, or one already uploaded. */
export type PreviewSource = File | { imageId: string } | null;

interface Preview {
  url: string;
  bytes: number;
}

type Look = PictureSettings & { displayAsIs: boolean };
const wantedOf = (settings: Look, paid: boolean) => JSON.stringify({ ...settingsOf(settings), displayAsIs: settings.displayAsIs, paid });

/** One picture as visitors get it, made by the server. */
async function visitorPicture(source: NonNullable<PreviewSource>, wanted: string, stop: AbortSignal): Promise<Blob> {
  const form = new FormData();
  const settings = JSON.parse(wanted) as Look;
  for (const [k, v] of Object.entries(settings)) form.append(k, String(v));
  if (source instanceof File) form.append('image', (await pictureToSend(source, settings.displayAsIs)).blob, 'preview');
  else form.append('imageId', source.imageId);
  return blob('/artworks/picture-preview', form, stop);
}

/** The picture exactly as the server would make it for visitors, a moment after the last change. */
export function usePicturePreview(source: PreviewSource, settings: Look, paid: boolean) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [state, setState] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const file = source instanceof File ? source : null;
  const imageId = source && !(source instanceof File) ? source.imageId : null;
  const wanted = wantedOf(settings, paid);

  useEffect(() => {
    if (!file && !imageId) setPreview(null);
    if ((!file && !imageId) || !validSize(settings.displaySize)) return setState({ busy: false, error: null });
    const stop = new AbortController();
    setState({ busy: true, error: null });
    const timer = setTimeout(async () => {
      try {
        const made = await visitorPicture(file ?? { imageId: imageId! }, wanted, stop.signal);
        if (stop.signal.aborted) return;
        setPreview({ url: URL.createObjectURL(made), bytes: made.size });
        setState({ busy: false, error: null });
      } catch (e) {
        if (!stop.signal.aborted) setState({ busy: false, error: (e as Error).message });
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [file, imageId, wanted, settings.displaySize]);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview.url)), [preview]);
  return { preview, ...state };
}

export interface VisitorPicture {
  url: string;
  width: number;
  height: number;
}

/** All pictures of the form as visitors get them, one after the other. Null: still being made. */
export function useVisitorPictures({ existingImages, files, form }: UploadState, paid: boolean) {
  const [made, setMade] = useState<(VisitorPicture | null)[]>(() => [...existingImages, ...files].map(() => null));
  const [error, setError] = useState<string | null>(null);
  // The form can't change behind the pop-up, so what it had when it opened is enough.
  const [start] = useState({ existingImages, files, wanted: wantedOf(form, paid) });
  useEffect(() => {
    const stop = new AbortController();
    const urls: string[] = [];
    const make = async () => {
      const sources = [...start.existingImages.map((i) => (i.adjustable === false ? i : { imageId: i.id })), ...start.files];
      for (const [at, source] of sources.entries()) {
        let picture: VisitorPicture;
        // Saved with its mark long ago: it stays as it is.
        if ('url' in source) picture = source;
        else {
          const file = await visitorPicture(source, start.wanted, stop.signal);
          const { width, height } = await createImageBitmap(file);
          if (stop.signal.aborted) return;
          const url = URL.createObjectURL(file);
          urls.push(url);
          picture = { url, width, height };
        }
        setMade((all) => all.map((p, i) => (i === at ? picture : p)));
      }
    };
    make().catch((e: Error) => !stop.signal.aborted && setError(e.message));
    return () => {
      stop.abort();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [start]);
  return { made, error };
}
