'use client';
import 'leaflet/dist/leaflet.css';
import './place-map.css';
import type { Map as LeafletMap } from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import type { Point } from './types';

export interface View extends Point {
  zoom: number;
}
/** Until an area is chosen. */
export const DHAKA: View = { lat: 23.78, lng: 90.39, zoom: 12 };

/**
 * OpenStreetMap, free and without a key. The pin stays in the middle and the map moves under it. `view`: where
 * it goes when that changes. `onView`: where it is now, or null while it moves.
 */
export function PlaceMap({ tiles, view, onView }: { tiles: string; view: View; onView: (view: View | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<LeafletMap | null>(null);
  const [state, setState] = useState<'loading' | 'moving' | 'still' | 'failed'>('loading');
  const latest = useRef({ onView, view, tiles });
  useEffect(() => {
    latest.current = { onView, view, tiles };
  });

  useEffect(() => {
    let made: LeafletMap | null = null;
    let gone = false;
    // Only when somebody opens the map: the rest of the site never loads it.
    import('leaflet').then(
      (module) => {
        if (gone || !box.current) return;
        const L = module.default ?? module;
        const { lat, lng, zoom } = latest.current.view;
        const now = L.map(box.current, { minZoom: 6, maxBounds: [[19.5, 86.5], [27.7, 94]], maxBoundsViscosity: 0.8, scrollWheelZoom: 'center', touchZoom: 'center' }).setView([lat, lng], zoom);
        made = now;
        now.attributionControl.setPrefix(false);
        L.tileLayer(latest.current.tiles, { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' }).addTo(now);
        const still = () => {
          setState('still');
          const at = now.getCenter();
          latest.current.onView({ lat: at.lat, lng: at.lng, zoom: now.getZoom() });
        };
        now.on('movestart', () => {
          setState('moving');
          latest.current.onView(null);
        });
        now.on('moveend', still);
        // Pressing a spot brings it under the pin.
        now.on('click', (e) => now.panTo(e.latlng));
        still();
        setMap(now);
      },
      () => !gone && setState('failed'),
    );
    return () => {
      gone = true;
      made?.remove();
    };
  }, []);

  useEffect(() => {
    // Without animation: a move during another one would be skipped.
    map?.setView([view.lat, view.lng], view.zoom, { animate: false });
  }, [map, view]);

  return (
    <div className="place-map" role="group" aria-label="Map">
      <div ref={box} />
      {state === 'failed' ? (
        <p className="absolute inset-0 grid place-items-center px-8 text-center text-sm text-muted">The map couldn’t load. Check your internet and try again. The pin is optional.</p>
      ) : (
        state !== 'loading' && (
          <span className={`place-pin ${state === 'moving' ? 'place-pin-up' : ''}`}>
            <svg width="40" height="50" viewBox="0 0 34 42" fill="none" role="img" aria-label="Your pin">
              <path d="M17 41C17 41 32 25.6 32 16A15 15 0 0 0 2 16C2 25.6 17 41 17 41Z" fill="currentColor" stroke="#fff" strokeWidth="2" />
              <circle cx="17" cy="16" r="5.5" fill="#fff" />
            </svg>
          </span>
        )
      )}
    </div>
  );
}
