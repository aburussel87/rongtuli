'use client';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Rotate } from '@/components/icons';
import { Busy, ErrorBox, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { CENTRED, clamp, cropImage, drawnSize, MAX_ZOOM, type Placement } from './crop';

const FRAMES = {
  avatar: { aspect: 1, width: 800, hint: 'Drag to centre your face, and zoom if you need to.' },
  banner: { aspect: 3, width: 2000, hint: 'Drag to choose what shows. Phones and wide screens cut the edges a little.' },
} as const;

/** Position, zoom and turn a picked photo, then save. Nothing is uploaded before Save. */
export function PhotoEditor({ kind, file, onClose, onSaved }: { kind: 'avatar' | 'banner'; file: File; onClose: () => void; onSaved: () => void }) {
  const { aspect, width, hint } = FRAMES[kind];
  const toast = useToast();
  const [src, setSrc] = useState<string>();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [broken, setBroken] = useState(false);
  const [place, setPlace] = useState<Placement>(CENTRED);
  const frame = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const move = (change: (p: Placement) => Placement) => size && setPlace((p) => clamp(size, aspect, change(p)));

  // Wheel and trackpad zoom. Added by hand because React's wheel events can't stop the page scrolling.
  useEffect(() => {
    const el = frame.current;
    if (!el || !size) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setPlace((p) => clamp(size, aspect, { ...p, zoom: p.zoom * Math.exp(-e.deltaY / 400) }));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [size, aspect]);

  /** One finger or the mouse drags; two fingers zoom. */
  const onPointerMove = (e: PointerEvent) => {
    const before = fingers.current.get(e.pointerId);
    if (!before || !frame.current) return;
    const now = { x: e.clientX, y: e.clientY };
    const other = [...fingers.current.entries()].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, now);
    const w = frame.current.clientWidth;
    // With two fingers down each one moves the photo by half, so together they drag at normal speed.
    const share = other ? 0.5 : 1;
    const spread = other ? Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y)) : 1;
    move((p) => ({ ...p, zoom: p.zoom * spread, x: p.x + ((now.x - before.x) / w) * share, y: p.y + ((now.y - before.y) / w) * share }));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
    if (!step) return;
    e.preventDefault();
    move((p) => ({ ...p, x: p.x + step[0], y: p.y + step[1] }));
  };

  const save = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      form.append('file', await cropImage(img.current!, aspect, place, width), 'photo.jpg');
      return api(`/me/${kind}`, { method: 'POST', body: form });
    },
    onSuccess: () => {
      toast(kind === 'avatar' ? 'Photo saved' : 'Banner saved', { tone: 'good' });
      onSaved();
      onClose();
    },
  });

  const drawn = size && drawnSize(size, aspect, place);
  if (broken) {
    return (
      <>
        <p className="text-sm text-muted">This photo can&apos;t be opened. Try another one, saved as JPG, PNG or WebP.</p>
        <button type="button" className="btn btn-soft mt-4" onClick={onClose}>
          Close
        </button>
      </>
    );
  }
  return (
    <>
      <div
        ref={frame}
        tabIndex={0}
        role="group"
        aria-label="Photo position. Drag, or use the arrow keys."
        style={{ aspectRatio: aspect }}
        className={`relative mx-auto w-full cursor-grab touch-none select-none overflow-hidden rounded-2xl bg-surface-2 active:cursor-grabbing ${kind === 'avatar' ? 'max-w-80' : ''}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => fingers.current.delete(e.pointerId)}
        onPointerCancel={(e) => fingers.current.delete(e.pointerId)}
        onKeyDown={onKeyDown}
      >
        {src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={img}
            src={src}
            alt=""
            draggable={false}
            onLoad={(e) => setSize({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })}
            onError={() => setBroken(true)}
            className="absolute max-w-none"
            style={
              drawn
                ? {
                    width: `${drawn.width * 100}%`,
                    height: `${drawn.height * aspect * 100}%`,
                    left: `${(0.5 + place.x) * 100}%`,
                    top: `${(0.5 + place.y * aspect) * 100}%`,
                    transform: `translate(-50%, -50%) rotate(${place.turns * 90}deg)`,
                  }
                : { opacity: 0 }
            }
          />
        )}
        {!size && (
          <span className="absolute inset-0 flex items-center justify-center">
            <Spinner />
          </span>
        )}
        {/* What stays visible once the photo is shown as a circle. */}
        {kind === 'avatar' && <span className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgb(20_18_50/0.55)] ring-2 ring-white" aria-hidden />}
      </div>
      <p className="mt-3 text-center text-xs text-muted">{hint}</p>
      <div className="mx-auto mt-4 flex max-w-80 items-center gap-3">
        <input
          type="range"
          aria-label="Zoom"
          className="min-w-0 flex-1 accent-[var(--color-primary)]"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={place.zoom}
          disabled={!size}
          onChange={(e) => {
            const zoom = Number(e.target.value);
            move((p) => ({ ...p, zoom }));
          }}
        />
        <button type="button" className="btn btn-soft btn-sm" disabled={!size} onClick={() => move((p) => ({ ...p, turns: (p.turns + 1) % 4, x: -p.y, y: p.x }))}>
          <Rotate size={16} /> Rotate
        </button>
      </div>
      <ErrorBox error={save.error} />
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn-primary" disabled={!size || save.isPending} onClick={() => save.mutate()}>
          <Busy on={save.isPending} label="Saving…">
            Save
          </Busy>
        </button>
      </div>
    </>
  );
}
