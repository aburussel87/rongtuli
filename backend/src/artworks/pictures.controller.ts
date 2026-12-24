import { Controller, ForbiddenException, Get, Headers, Param, ParseUUIDPipe, Res, StreamableFile } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { ArtworkPicturesService } from './artwork-pictures.service';
import { seal } from './seal.util';

/** The pictures shown on the site. See `pictureUrl`. */
@ApiTags('artworks')
@Controller('pictures')
export class PicturesController {
  constructor(private readonly pictures: ArtworkPicturesService) {}

  @Public()
  @Throttle({ default: { limit: 1200, ttl: 60_000 } })
  @Get(':imageId/:version')
  async show(
    @Param('imageId', ParseUUIDPipe) imageId: string,
    @Param('version') version: string,
    @Headers('x-requested-with') requestedWith: string | undefined,
    @Headers('sec-fetch-site') fetchSite: string | undefined,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() viewer?: AuthUser,
  ) {
    const open = version.endsWith('.webp');
    // Opened as a link, in a new tab or from another site: only the site's own pages may ask.
    if (!open && (!requestedWith || (fetchSite && fetchSite !== 'same-origin'))) {
      throw new ForbiddenException('The artist does not allow downloading this picture');
    }
    const picture = await this.pictures.show(imageId, open, viewer);
    res.setHeader('Cache-Control', `private, max-age=${open ? 3600 : 604_800}`);
    res.setHeader('Vary', 'X-Requested-With, Cookie');
    res.setHeader('X-Robots-Tag', 'noimageindex');
    res.setHeader('Content-Type', open ? 'image/webp' : 'application/octet-stream');
    return new StreamableFile(open ? picture : seal(picture));
  }
}
