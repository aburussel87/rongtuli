import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { areaLabel } from './address';
import { MapSearchService } from './map-search.service';
import { AREAS, guessArea, inCountry, plain } from './place-tree';

const MOST = 8;

@Injectable()
export class PlacesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly map: MapSearchService,
  ) {}

  /** Our own areas first, then streets and buildings. Without the map service the areas are still found. */
  async search(q: string) {
    const words = plain(q).split(' ').filter(Boolean);
    const areas = words.length
      ? AREAS.filter((a) => {
          const all = [...a.names, ...a.districtNames].join(' ');
          return words.every((w) => all.includes(w)) && a.names.some((n) => words.some((w) => n.includes(w)));
        })
          .sort((a, b) => Number(b.names[0].startsWith(words[0])) - Number(a.names[0].startsWith(words[0])))
          .slice(0, 3)
      : [];
    const streets = (await this.map.search(q)) ?? [];
    const results = [
      // An area is a choice in the lists. Its middle is nobody's address, so it gets no pin.
      ...areas.map((a) => ({ name: a.area, note: a.city ? a.district : `${a.district}, ${a.division} division`, lat: a.lat, lng: a.lng, area: { division: a.division, district: a.district, area: a.area } })),
      ...streets.map((f) => ({ name: f.names[0], note: f.names.slice(1, 5).join(', '), lat: f.lat, lng: f.lng, area: null })),
    ];
    return { results: results.filter((r, i) => r.name && results.findIndex((x) => x.name === r.name && x.note === r.note) === i).slice(0, MOST) };
  }

  /** The address at a point on the map, as far as it is known. The person checks it. */
  async at(lat: number, lng: number) {
    if (!inCountry({ lat, lng })) throw new BadRequestException('Choose a place in Bangladesh');
    const found = (await this.map.at(lat, lng))?.[0];
    const { division, district, area, city } = guessArea({ lat, lng }, found?.names);
    const street = found?.street ?? null;
    const house = found?.house ?? null;
    return { division, district, area, house: city ? house : null, line1: street && house && !city ? `House ${house}, ${street}` : street, postcode: found?.postcode && /^\d{4}$/.test(found.postcode) ? found.postcode : null };
  }

  /** What this member filled in last, to start the next form with. */
  async mine(userId: string) {
    const [artwork, order, commission] = await Promise.all([
      this.prisma.artwork.findFirst({ where: { artistId: userId, shipsFromPlace: { not: Prisma.DbNull } }, select: { shipsFromPlace: true }, orderBy: { updatedAt: 'desc' } }),
      this.prisma.order.findFirst({ where: { buyerId: userId, shipPlace: { not: Prisma.DbNull } }, select: { shipPlace: true, shipName: true, createdAt: true }, orderBy: { createdAt: 'desc' } }),
      this.prisma.commission.findFirst({ where: { buyerId: userId, shipPlace: { not: Prisma.DbNull } }, select: { shipPlace: true, shipName: true, paidAt: true }, orderBy: { paidAt: 'desc' } }),
    ]);
    const last = commission?.paidAt && (!order || commission.paidAt > order.createdAt) ? commission : order;
    return { from: artwork?.shipsFromPlace ?? null, to: last && { name: last.shipName, place: last.shipPlace } };
  }
}
