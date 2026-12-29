/** A full address in Bangladesh, as the API keeps it. */
export interface Place {
  division: string;
  district: string;
  area: string;
  /** Only in Dhaka city. */
  house?: string;
  line1: string;
  line2?: string;
  postcode?: string;
  /** The pin on the map. */
  lat?: number;
  lng?: number;
}

export interface Point {
  lat: number;
  lng: number;
}

export interface District extends Point {
  name: string;
  /** Dhaka North and Dhaka South: these have areas and house numbers. */
  city: boolean;
  areas: (Point & { name: string })[];
}

export interface Division {
  division: string;
  districts: District[];
}

/** An address while it is being filled in. */
export interface Draft {
  division: string;
  district: string;
  area: string;
  house: string;
  line1: string;
  line2: string;
  postcode: string;
  pin: Point | null;
}

export const draftOf = (p: Place | null): Draft => ({
  division: p?.division ?? '',
  district: p?.district ?? '',
  area: p?.area ?? '',
  house: p?.house ?? '',
  line1: p?.line1 ?? '',
  line2: p?.line2 ?? '',
  postcode: p?.postcode ?? '',
  pin: p?.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : null,
});

export const placeOf = ({ pin, ...d }: Draft, city: boolean): Place => ({
  division: d.division,
  district: d.district,
  area: d.area,
  ...(city && d.house.trim() ? { house: d.house.trim() } : {}),
  line1: d.line1.trim(),
  ...(d.line2.trim() ? { line2: d.line2.trim() } : {}),
  ...(d.postcode.trim() ? { postcode: d.postcode.trim() } : {}),
  ...pin,
});

/** What is still missing, in the order of the form. */
export function missing(d: Draft, city: boolean): string | null {
  if (!d.division) return 'Choose a division';
  if (!d.district) return 'Choose a district';
  if (!d.area) return city ? 'Choose an area' : 'Choose an upazila';
  if (d.line1.trim().length < 3) return city ? 'Fill in the road, block or sector' : 'Fill in address line 1';
  if (d.postcode.trim() && !/^\d{4}$/.test(d.postcode.trim())) return 'A postcode has 4 digits';
  return null;
}

/** "Mirpur, Dhaka North". */
export const areaOf = (p: Pick<Place, 'area' | 'district'>) => `${p.area}, ${p.district.replace(/ \(.*/, '')}`;
export const linesOf = (p: Place) => [
  [p.house && (/^\d/.test(p.house) ? `House ${p.house}` : p.house), p.line1, p.line2].filter(Boolean).join(', '),
  [areaOf(p), p.postcode].filter(Boolean).join(' '),
];
