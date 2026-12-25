'use client';
import { useEffect, useState } from 'react';
import { blob } from '@/lib/api';
import { settingsOf, validSize, type PictureSettings } from './picture-settings';
import { pictureToSend } from './shrink-picture';

/** A picture just chosen, or one already uploaded. */
export type PreviewSource = File | { imageId: string } | null;

interface Preview {
  url: string;
  bytes: number;
}

/** The picture exactly as the server would make it for visitors, a moment after the last change. */
export function usePicturePreview(source: PreviewSource, settings: PictureSettings & { displayAsIs: boolean }, paid: boolean) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [state, setState] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const file = source instanceof File ? source : null;
  const imageId = source && !(source instanceof File) ? source.imageId : null;
  const wanted = JSON.stringify({ ...settingsOf(settings), displayAsIs: settings.displayAsIs, paid });

  useEffect(() => {
    if (!file && !imageId) setPreview(null);
    if ((!file && !imageId) || !validSize(settings.displaySize)) return setState({ busy: false, error: null });
    const stop = new AbortController();
    setState({ busy: true, error: null });
    const timer = setTimeout(async () => {
      try {
        const form = new FormData();
        for (const [k, v] of Object.entries(JSON.parse(wanted) as Record<string, unknown>)) form.append(k, String(v));
        if (file) form.append('image', (await pictureToSend(file, settings.displayAsIs)).blob, 'preview');
        else form.append('imageId', imageId!);
        const made = await blob('/artworks/picture-preview', form, stop.signal);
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
  }, [file, imageId, wanted, settings.displaySize, settings.displayAsIs]);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview.url)), [preview]);
  return { preview, ...state };
}
