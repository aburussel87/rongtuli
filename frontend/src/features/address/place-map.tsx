'use client';
import 'leaflet/dist/leaflet.css';
import './place-map.css';
import type { Map as LeafletMap, Marker } from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import type { Point } from './types';

export interface View extends Point {
  zoom: number;
}
/** The whole country. */
export const COUNTRY: View = { lat: 23.75, lng: 90.35, zoom: 6 };

const PIN = `<svg width="34" height="42" viewBox="0 0 34 42" fill="none"><path d="M17 41C17 41 32 25.6 32 16A15 15 0 0 0 2 16C2 25.6 17 41 17 41Z" fill="currentColor" stroke="#fff" stroke-width="2"/><circle cx="17" cy="16" r="5.5" fill="#fff"/></svg>`;

/** OpenStreetMap, free and without a key. `view`: where it goes when that changes. Press it, or drag the pin, to place the pin. */
export function PlaceMap({ tiles, view, pin, onPin }: { tiles: string; view: View; pin: Point | null; onPin: (at: Point) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<{ L: typeof import('leaflet'); map: LeafletMap } | null>(null);
  const marker = useRef<Marker | null>(null);
  const latest = useRef({ onPin, view, tiles });
  useEffect(() => {
    latest.current = { onPin, view, tiles };
  });

  useEffect(() => {
    let made: LeafletMap | null = null;
    let gone = false;
    // Only when somebody opens an address: the rest of the site never loads it.
    void import('leaflet').then((module) => {
      if (gone || !box.current) return;
      const L = module.default ?? module;
      const { lat, lng, zoom } = latest.current.view;
      made = L.map(box.current, { minZoom: 6, maxBounds: [[19.5, 86.5], [27.7, 94]], maxBoundsViscosity: 0.8 }).setView([lat, lng], zoom);
      made.attributionControl.setPrefix(false);
      L.tileLayer(latest.current.tiles, { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' }).addTo(made);
      const pressed = made;
      made.on('click', (e) => {
        latest.current.onPin(e.latlng.wrap());
        // From far away nobody can point at a house: go closer, to drag the pin to the right spot.
        if (pressed.getZoom() < 14) pressed.setView(e.latlng, 16, { animate: false });
      });
      setMap({ L, map: made });
    });
    return () => {
      gone = true;
      made?.remove();
      marker.current = null;
    };
  }, []);

  useEffect(() => {
    // Without animation: a move during another one would be skipped.
    map?.map.setView([view.lat, view.lng], view.zoom, { animate: false });
  }, [map, view]);

  useEffect(() => {
    if (!map) return;
    if (!pin) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (marker.current) {
      marker.current.setLatLng(pin);
      return;
    }
    marker.current = map.L.marker(pin, { draggable: true, alt: 'Your pin', icon: map.L.divIcon({ html: PIN, className: 'place-pin', iconSize: [34, 42], iconAnchor: [17, 41] }) }).addTo(map.map);
    marker.current.on('dragend', () => latest.current.onPin(marker.current!.getLatLng().wrap()));
  }, [map, pin]);

  return (
    <div className="place-map" role="group" aria-label="Map">
      <div ref={box} />
    </div>
  );
}
