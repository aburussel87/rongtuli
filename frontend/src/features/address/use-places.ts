import { useQuery } from '@tanstack/react-query';
import { get } from '@/lib/api';
import type { Division, Place, Point } from './types';

/** Every division, district and area. It hardly ever changes. */
export const usePlaces = () => useQuery({ queryKey: ['places'], queryFn: () => get<{ divisions: Division[]; tiles: string }>('/places'), staleTime: Infinity });

/** The addresses this member used last, to start with. */
export const useMyPlaces = (enabled: boolean) =>
  useQuery({ queryKey: ['my-places'], queryFn: () => get<{ from: Place | null; to: { name: string; place: Place } | null }>('/places/mine'), enabled, staleTime: 0 });

export interface Found extends Point {
  name: string;
  note: string;
  /** Set for a whole area: it is chosen in the lists and gets no pin. */
  area: Pick<Place, 'division' | 'district' | 'area'> | null;
}

export const searchPlaces = (q: string) => get<{ results: Found[] }>(`/places/search?q=${encodeURIComponent(q)}`).then((r) => r.results);

/** The address at a point, as far as the map knows it. */
export const addressAt = ({ lat, lng }: Point) =>
  get<{ division: string; district: string; area: string; house: string | null; line1: string | null; postcode: string | null }>(`/places/at?lat=${lat}&lng=${lng}`);
