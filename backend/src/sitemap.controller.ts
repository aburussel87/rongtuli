import { Controller, Get, Header } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PUBLIC_ARTWORK } from './artworks/visible';
import { Public } from './common/decorators/public.decorator';
import { TtlCache } from './common/utils/ttl-cache';
import { PrismaService } from './database/prisma.service';

/**
 * Public, indexable pages for the web app's sitemap.xml.
 * Only what an anonymous visitor can see: published, non-mature work by active artists.
 */
@ApiTags('sitemap')
@Controller('sitemap')
export class SitemapController {
  /** Crawlers fetch this often and it scans many rows: rebuilt at most every 15 minutes. */
  private readonly cache = new TtlCache<Awaited<ReturnType<SitemapController['load']>>>(15 * 60_000, 1);

  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @Header('Cache-Control', 'public, max-age=900')
  list() {
    return this.cache.get('all', () => this.load());
  }

  private async load() {
    const [artworks, artists] = await Promise.all([
      this.prisma.artwork.findMany({
        where: { ...PUBLIC_ARTWORK, isMature: false },
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
        take: 45000,
      }),
      this.prisma.user.findMany({
        where: {
          isActive: true,
          role: 'USER',
          artworks: { some: { status: 'PUBLISHED', isMature: false } },
        },
        select: { username: true, updatedAt: true },
        take: 5000,
      }),
    ]);
    return { artworks, artists };
  }
}
