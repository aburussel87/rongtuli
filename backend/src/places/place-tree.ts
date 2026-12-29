import { PLACE_LIST } from './place-list';

export interface Area {
  division: string;
  district: string;
  area: string;
  lat: number;
  lng: number;
  /** Names to recognise it by, in English and Bangla. */
  names: string[];
  districtNames: string[];
  city: boolean;
}

const read = (row: string) => {
  const [name, bangla, lat, lng] = row.split('|');
  return { name, bangla, lat: Number(lat), lng: Number(lng) };
};

/** One spelling for comparing: "Uttara East Thana" and "uttara east" are the same place. */
export const plain = (name: string) =>
  name
    .toLowerCase()
    .replace(/\(.*?\)|['’]/g, '')
    .replace(/\b(sadar|upazila|thana|district|division|metropolitan|residential area)\b|সদর|উপজেলা|থানা|জেলা|বিভাগ|মহানগর/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();

/** What the address form offers, as sent to the website and the app. */
export const TREE = PLACE_LIST.map((d) => ({
  division: d.division,
  districts: d.districts.map((x) => {
    const { name, lat, lng } = read(x.at);
    return { name, city: !!x.city, lat, lng, areas: x.areas.split(';').map(read).map((a) => ({ name: a.name, lat: a.lat, lng: a.lng })) };
  }),
}));

export const AREAS: Area[] = PLACE_LIST.flatMap((d) =>
  d.districts.flatMap((x) => {
    const at = read(x.at);
    return x.areas.split(';').map(read).map((a) => ({
      division: d.division,
      district: at.name,
      area: a.name,
      lat: a.lat,
      lng: a.lng,
      names: [a.name, a.bangla].map(plain).filter(Boolean),
      districtNames: [at.name, at.bangla].map(plain).filter(Boolean),
      city: !!x.city,
    }));
  }),
);

export const findArea = (p: { division: string; district: string; area: string }) =>
  AREAS.find((a) => a.division === p.division && a.district === p.district && a.area === p.area);

/** Kilometres, close enough within one country. */
export const distance = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
  Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 111 * Math.cos((a.lat * Math.PI) / 180));

/** The country with a little room around it. */
export const BOX = { west: 88, south: 20.5, east: 92.7, north: 26.7 };
export const inCountry = (p: { lat: number; lng: number }) => p.lat >= BOX.south && p.lat <= BOX.north && p.lng >= BOX.west && p.lng <= BOX.east;

/** The area a point is most likely in. `hints`: names the map service gave for it. */
export function guessArea(at: { lat: number; lng: number }, hints: string[] = []): Area {
  const known = new Set(hints.map(plain).filter(Boolean));
  const near = AREAS.map((a) => ({ a, km: distance(at, a) })).sort((x, y) => x.km - y.km);
  const inDistrict = near.filter(({ a }) => a.districtNames.some((n) => known.has(n)));
  // Dhaka is both a city and a district around it: the nearest area decides.
  const pool = inDistrict.length && !known.has('dhaka') && !known.has('ঢাকা') ? inDistrict : near;
  return (pool.find(({ a, km }) => km < 25 && a.names.some((n) => known.has(n))) ?? pool[0]).a;
}
