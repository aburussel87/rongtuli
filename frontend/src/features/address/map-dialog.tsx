'use client';
import { useEffect, useState } from 'react';
import { Crosshair, MapPin } from '@/components/icons';
import { Modal } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { myLocation } from './my-location';
import { PlaceMap, type View } from './place-map';
import { PlaceSearch } from './place-search';
import { areaOf, type Point } from './types';
import { addressAt } from './use-places';

/** From further away nobody can point at a house. */
const CLOSE = 14;

/** The map on its own: it moves under the pin, as in food and ride apps. */
export function MapDialog({ tiles, start, onPick, onClose }: { tiles: string; start: View; onPick: (at: Point) => void; onClose: () => void }) {
  const toast = useToast();
  const [view, setView] = useState(start);
  const [now, setNow] = useState<View | null>(null);
  const [locating, setLocating] = useState(false);
  const [name, setName] = useState<{ text: string; bad?: boolean } | null>(null);
  const near = !!now && now.zoom >= CLOSE;

  // What is under the pin, once the map has settled.
  useEffect(() => {
    setName(null);
    if (!now || !near) return;
    let current = true;
    const wait = setTimeout(
      () =>
        addressAt(now).then(
          (a) => current && setName({ text: [[a.house, a.line1].filter(Boolean).join(', '), areaOf(a)].filter(Boolean).join(', ') }),
          (e: Error) => current && setName(e instanceof ApiError && e.status === 400 ? { text: e.message, bad: true } : { text: 'The address wasn’t found. You can still confirm the pin.' }),
        ),
      700,
    );
    return () => {
      current = false;
      clearTimeout(wait);
    };
  }, [now, near]);

  const locate = () => {
    setLocating(true);
    myLocation()
      .then((at) => setView({ ...at, zoom: 18 }), (e: Error) => toast(e.message, { tone: 'bad' }))
      .finally(() => setLocating(false));
  };

  return (
    <Modal open onClose={onClose} title="Pin the address" wide>
      <div className="space-y-3">
        <p className="-mt-2 text-sm text-muted">Move the map so the pin sits on the door.</p>
        <PlaceSearch onFound={(f) => setView({ lat: f.lat, lng: f.lng, zoom: f.area ? 15 : 18 })} />
        <div className="relative">
          <PlaceMap tiles={tiles} view={view} onView={setNow} />
          <button type="button" className="btn btn-soft btn-sm absolute bottom-6 left-3 z-[1] shadow-[var(--shadow-lift)]" onClick={locate} disabled={locating}>
            <Crosshair size={16} className="text-primary" /> {locating ? 'Finding you…' : 'Use my current location'}
          </button>
        </div>
        <p aria-live="polite" className={`flex min-h-10 items-start gap-2 text-sm ${name?.bad ? 'text-bad' : 'text-ink-2'}`}>
          <MapPin size={18} className="mt-px shrink-0 text-primary" />
          <span className="line-clamp-2 min-w-0">{!now ? 'Moving…' : !near ? 'Go closer, until you see the street.' : (name?.text ?? 'Finding the address…')}</span>
        </p>
        <button type="button" className="btn btn-primary w-full" disabled={!near || name?.bad} onClick={() => now && onPick(now)}>
          Confirm this location
        </button>
      </div>
    </Modal>
  );
}
