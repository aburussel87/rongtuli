import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ShippingAddressDto } from '../shop/dto/shop.dto';
import type { PlaceDto } from './dto/place.dto';
import { findArea, inCountry } from './place-tree';

/** What anybody may see: "Mirpur, Dhaka North". Never the house or the pin. */
export const areaLabel = (p: Pick<PlaceDto, 'area' | 'district'>) => (p.district.startsWith('Dhaka (') ? `${p.area}, Dhaka` : `${p.area}, ${p.district}`);

/** As it is stored, once the area is known to exist. */
export function placeToStore(p: PlaceDto): Prisma.InputJsonObject {
  const area = findArea(p);
  if (!area) throw new BadRequestException('Choose the division, district and area from the lists');
  const pin = p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : null;
  if (pin && !inCountry(pin)) throw new BadRequestException('The pin must be in Bangladesh');
  const { division, district, area: name, house, line1, line2, postcode } = p;
  return { division, district, area: name, ...(house && area.city ? { house } : {}), line1, ...(line2 ? { line2 } : {}), ...(postcode ? { postcode } : {}), ...pin };
}

const houseText = (house: string) => (/^\d/.test(house) ? `House ${house}` : house);

/** The columns of an order or commission. The text ones are always filled: receipts and older apps show those. */
export function shippingColumns(s: ShippingAddressDto) {
  if (!s.place) return { shipName: s.name, shipStreet: s.street, shipCity: s.city, shipPostcode: s.postcode, shipCountry: s.country };
  const shipPlace = placeToStore(s.place);
  const { house, line1, line2 } = shipPlace as unknown as PlaceDto;
  return {
    shipName: s.name,
    shipStreet: [house && houseText(house), line1, line2].filter(Boolean).join(', '),
    shipCity: areaLabel(s.place),
    shipPostcode: s.place.postcode ?? '',
    shipCountry: 'Bangladesh',
    shipPlace,
  };
}

/** Where an artwork is sent from. Undefined: nothing was said about it. Null: no longer. */
export function shipsFromColumns(dto: { shipsFrom?: string; shipsFromPlace?: PlaceDto | null }, now?: string | null) {
  if (dto.shipsFromPlace) return { shipsFrom: areaLabel(dto.shipsFromPlace), shipsFromPlace: placeToStore(dto.shipsFromPlace) };
  if (dto.shipsFromPlace === null) return { shipsFrom: null, shipsFromPlace: Prisma.DbNull };
  // Typed in an older app: the full address no longer belongs to it, unless the text is unchanged.
  if (dto.shipsFrom !== undefined && dto.shipsFrom !== now) return { shipsFrom: dto.shipsFrom, shipsFromPlace: Prisma.DbNull };
  return {};
}
