import { Injectable, Logger } from '@nestjs/common';
import { BOX } from './place-tree';

export interface Found {
  lat: number;
  lng: number;
  /** The place itself and what it lies in, smallest first. */
  names: string[];
  street?: string;
  house?: string;
  postcode?: string;
}

const HOST = 'https://photon.komoot.io';
const TIMEOUT_MS = 4000;
/** A free service shared by everybody: at most this often, and never the same question twice in a row. */
const GAP_MS = 350;
const MOST_WAITING = 6;
/** After it fails or refuses, it is left alone this long. */
const REST_MS = 60_000;
const REMEMBER = 1000;

/** Finds streets and places on OpenStreetMap, through Photon. Free, no key. Returns null when it can't be asked now. */
@Injectable()
export class MapSearchService {
  private readonly logger = new Logger(MapSearchService.name);
  private readonly known = new Map<string, Found[]>();
  private line: Promise<unknown> = Promise.resolve();
  private waiting = 0;
  private restUntil = 0;

  search(q: string): Promise<Found[] | null> {
    return this.ask(`/api/?${new URLSearchParams({ q: q.toLowerCase(), limit: '6', lang: 'en', lat: '23.78', lon: '90.40', bbox: [BOX.west, BOX.south, BOX.east, BOX.north].join(',') })}`);
  }

  /** About 10 metres exact, so pressing nearly the same spot is answered from memory. */
  at(lat: number, lng: number): Promise<Found[] | null> {
    return this.ask(`/reverse?${new URLSearchParams({ lat: lat.toFixed(4), lon: lng.toFixed(4), limit: '1', lang: 'en' })}`);
  }

  private async ask(path: string): Promise<Found[] | null> {
    const before = this.known.get(path);
    if (before) return before;
    if (Date.now() < this.restUntil || this.waiting >= MOST_WAITING) return null;
    this.waiting++;
    const turn = this.line.then(() => this.fetch(path));
    this.line = turn.then(() => new Promise((next) => setTimeout(next, GAP_MS)));
    try {
      return await turn;
    } finally {
      this.waiting--;
    }
  }

  private async fetch(path: string): Promise<Found[] | null> {
    if (Date.now() < this.restUntil) return null;
    try {
      const res = await fetch(HOST + path, { headers: { 'User-Agent': 'tulio.bd address form' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`answered ${res.status}`);
      const { features } = (await res.json()) as { features: { properties: Record<string, string | undefined>; geometry: { coordinates: [number, number] } }[] };
      const found = features
        .filter((f) => f.properties.countrycode === 'BD')
        .map(({ properties: p, geometry }) => ({
          lat: geometry.coordinates[1],
          lng: geometry.coordinates[0],
          names: [p.name, p.street, p.locality, p.district, p.city, p.county, p.state].filter((n, i, all): n is string => !!n && all.indexOf(n) === i),
          street: p.street ?? (p.osm_key === 'highway' ? p.name : undefined),
          house: p.housenumber,
          postcode: p.postcode,
        }));
      if (this.known.size >= REMEMBER) this.known.delete(this.known.keys().next().value!);
      this.known.set(path, found);
      return found;
    } catch (err) {
      this.restUntil = Date.now() + REST_MS;
      this.logger.warn(`map search rests for a minute: ${(err as Error).message}`);
      return null;
    }
  }
}
