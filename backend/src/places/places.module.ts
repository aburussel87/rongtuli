import { Module } from '@nestjs/common';
import { MapSearchService } from './map-search.service';
import { PlacesController } from './places.controller';
import { PlacesService } from './places.service';

@Module({ controllers: [PlacesController], providers: [PlacesService, MapSearchService] })
export class PlacesModule {}
