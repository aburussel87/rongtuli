/* Copied from frontend/src/components/picture/index.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
import { unseal } from './unseal';

interface Props {
  src: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
  /** Real size, so the page keeps the right space while it loads. */
  width?: number;
  height?: number;
}

/**
 * An artwork picture. When the artist allows free downloads it is a normal image. Otherwise it
 * comes sealed and it is drawn on a canvas: no file link in the page, no "Save image" and
 * nothing to open in a new tab.
 */
export function Picture(props: Props) {
  const path = props.src.split('?')[0];
  if (!path.includes('/pictures/') || path.endsWith('.webp')) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...props} loading="lazy" />;
  }
  return <SealedPicture {...props} />;
}

function SealedPicture({ src, alt, className, style, width, height }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const stop = new AbortController();
    const load = async () => {
      // Another address is the Cloudflare Worker, which goes by the Origin header alone. A header of
      // our own would make the browser send an extra request for every picture.
      const headers: HeadersInit = src.startsWith('/') ? { 'X-Requested-With': 'fetch' } : {};
      const res = await fetch(src, { headers, signal: stop.signal });
      if (!res.ok) return;
      const bitmap = await createImageBitmap(unseal(await res.arrayBuffer()));
      if (!stop.signal.aborted) {
        // No more pixels than the screen shows: saves a lot of memory in a long feed.
        const box = canvas.getBoundingClientRect();
        const scale = Math.min(1, Math.max(box.width / bitmap.width, box.height / bitmap.height, 0.05) * Math.max(1, devicePixelRatio));
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        }
      }
      bitmap.close();
    };
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        load().catch(() => {}); // like a broken image: the space stays empty
      },
      { rootMargin: '600px' },
    );
    seen.observe(canvas);
    return () => {
      seen.disconnect();
      stop.abort();
    };
  }, [src]);

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className={className}
      style={style}
      {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true })}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}
