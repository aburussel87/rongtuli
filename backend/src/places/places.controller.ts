import { Controller, Get, Header, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { PlaceAtDto, PlaceSearchDto } from './dto/place.dto';
import { TREE } from './place-tree';
import { PlacesService } from './places.service';

/** The map's pictures. Sent from here, so another map can be used without a new version of the app. */
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

/** Addresses in Bangladesh, for "Ships from" and for where an order goes. */
@ApiTags('places')
@Controller('places')
export class PlacesController {
  constructor(private readonly places: PlacesService) {}

  @Public()
  @Header('Cache-Control', 'public, max-age=86400')
  @Get()
  tree() {
    return { divisions: TREE, tiles: TILES };
  }

  @Get('mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.places.mine(user.id);
  }

  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @Get('search')
  search(@Query() { q }: PlaceSearchDto) {
    return this.places.search(q);
  }

  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @Get('at')
  at(@Query() { lat, lng }: PlaceAtDto) {
    return this.places.at(lat, lng);
  }
}
