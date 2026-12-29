import { MapPin } from '@/components/icons';
import type { Place } from './types';

/** Opens the pin in the maps app, for whoever has to deliver. */
export const MapLink = ({ place }: { place?: Place | null }) =>
  place?.lat != null && place.lng != null ? (
    <a href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`} target="_blank" rel="noopener noreferrer" className="link mt-2 inline-flex items-center gap-1.5 text-sm">
      <MapPin size={15} /> Open the pin in Maps
    </a>
  ) : null;
