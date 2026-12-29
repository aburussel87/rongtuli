import { useRef, useState } from 'react';
import { useToast } from '@/lib/toast';
import { DHAKA, type View } from './place-map';
import { draftOf, type Division, type Draft, type Place, type Point } from './types';
import { addressAt } from './use-places';

/** Whether a pin can be in this area: one of the four closest to it. That fits crowded Dhaka and wide upazilas alike. */
const belongs = (pin: Point, area: Point, divisions: Division[]) => {
  const far = (p: Point) => Math.hypot(p.lat - pin.lat, p.lng - pin.lng);
  const all = divisions.flatMap((v) => v.districts.flatMap((x) => x.areas));
  return all.filter((a) => far(a) < far(area)).length < 4;
};

/** The address in the dialog: the lists say where the map opens, and the map fills in the lists. */
export function useDraft(start: Place | null, divisions: Division[]) {
  const toast = useToast();
  const [d, setDraft] = useState(() => draftOf(start));
  /** Where the map opens when there is no pin. */
  const [view, setView] = useState<View>(() => {
    const at = divisions.flatMap((x) => x.districts).find((x) => x.name === start?.district)?.areas.find((x) => x.name === start?.area);
    return at ? { lat: at.lat, lng: at.lng, zoom: 14 } : DHAKA;
  });
  const [looking, setLooking] = useState(false);
  const turn = useRef(0);
  /** What the map filled in. Anything typed by hand stays. */
  const filled = useRef({ house: '', line1: '', postcode: '' });

  const districts = divisions.find((x) => x.division === d.division)?.districts ?? [];
  const district = districts.find((x) => x.name === d.district);
  const set = (change: Partial<Draft>) => setDraft((now) => ({ ...now, ...change }));

  /** Chosen in the lists. A pin somewhere else no longer belongs to it. */
  const go = (change: Partial<Draft>, at: Point | undefined, zoom: number) => {
    turn.current++;
    setLooking(false);
    const keep = !!d.pin && !!at && !!change.area && belongs(d.pin, at, divisions);
    set({ ...change, ...(keep ? {} : { pin: null }) });
    if (at && !keep) setView({ lat: at.lat, lng: at.lng, zoom });
  };
  const chooseDivision = (division: string) => go({ division, district: '', area: '' }, divisions.find((x) => x.division === division)?.districts[0], 8);
  const chooseDistrict = (name: string) => go({ district: name, area: '' }, districts.find((x) => x.name === name), name.startsWith('Dhaka ') ? 12 : 10);
  const chooseArea = (name: string) => go({ area: name }, district?.areas.find((x) => x.name === name), 14);

  const place = async (pin: Point) => {
    const mine = ++turn.current;
    set({ pin: { lat: +pin.lat.toFixed(6), lng: +pin.lng.toFixed(6) } });
    setLooking(true);
    try {
      const at = await addressAt(pin);
      if (mine !== turn.current) return;
      setDraft((now) => {
        const next = { ...now, division: at.division, district: at.district, area: at.area };
        for (const key of ['house', 'line1', 'postcode'] as const) {
          if (now[key] && now[key] !== filled.current[key]) continue;
          next[key] = at[key] ?? '';
        }
        return next;
      });
      filled.current = { house: at.house ?? '', line1: at.line1 ?? '', postcode: at.postcode ?? '' };
    } catch (e) {
      if (mine === turn.current) toast((e as Error).message, { tone: 'bad' });
    }
    if (mine === turn.current) setLooking(false);
  };
  return { d, set, view, looking, districts, district, chooseDivision, chooseDistrict, chooseArea, place };
}
