'use client';
import { useEffect, useState } from 'react';
import { blob } from '@/lib/api';
import { settingsOf, SIZE, validSize, type PictureSettings } from './picture-settings';

/** A picture just chosen, or one already uploaded. */
export type PreviewSource = File | { imageId: string } | null;

const small = new WeakMap<File, Promise<Blob>>();

/** The largest size visitors can get is enough to try settings on, and much quicker to send than the full photo. */
function shrink(file: File): Promise<Blob> {
  let done = small.get(file);
  if (!done) {
    done = (async () => {
      const img = await createImageBitmap(file);
      const scale = Math.min(1, SIZE.max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      img.close();
      return new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b ?? file), 'image/webp', 0.95));
    })();
    done.catch(() => small.delete(file));
    small.set(file, done);
  }
  return done;
}

interface Preview {
  url: string;
  bytes: number;
}

/** The picture exactly as the server would make it for visitors, a moment after the last change. */
export function usePicturePreview(source: PreviewSource, settings: PictureSettings, paid: boolean) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [state, setState] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const file = source instanceof File ? source : null;
  const imageId = source && !(source instanceof File) ? source.imageId : null;
  const wanted = JSON.stringify({ ...settingsOf(settings), paid });

  useEffect(() => {
    if (!file && !imageId) setPreview(null);
    if ((!file && !imageId) || !validSize(settings.displaySize)) return setState({ busy: false, error: null });
    const stop = new AbortController();
    setState({ busy: true, error: null });
    const timer = setTimeout(async () => {
      try {
        const form = new FormData();
        for (const [k, v] of Object.entries(JSON.parse(wanted) as Record<string, unknown>)) form.append(k, String(v));
        if (file) form.append('image', await shrink(file), 'preview.webp');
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
  }, [file, imageId, wanted, settings.displaySize]);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview.url)), [preview]);
  return { preview, ...state };
}
