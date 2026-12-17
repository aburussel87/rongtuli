import { Controller, Get, Header } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from './common/decorators/public.decorator';
import { PrismaService } from './database/prisma.service';

/**
 * Public, indexable pages for the web app's sitemap.xml.
 * Only what an anonymous visitor can see: published, non-mature work by active artists.
 */
@ApiTags('sitemap')
@Controller('sitemap')
export class SitemapController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @Header('Cache-Control', 'public, max-age=900')
  async list() {
    const [artworks, artists] = await Promise.all([
      this.prisma.artwork.findMany({
        where: { status: 'PUBLISHED', isMature: false, artist: { isActive: true } },
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
        take: 45000,
      }),
      this.prisma.user.findMany({
        where: {
          isActive: true,
          role: { not: 'SUPER_ADMIN' },
          artworks: { some: { status: 'PUBLISHED', isMature: false } },
        },
        select: { username: true, updatedAt: true },
        take: 5000,
      }),
    ]);
    return { artworks, artists };
  }
}
