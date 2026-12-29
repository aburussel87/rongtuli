import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { can, isStaff, type AuthUser } from '../common/interfaces/auth-user.interface';
import { PrismaService } from '../database/prisma.service';
import { assertImage, EXT_FOR, imageSize, MIME_FOR, processPublicImage, sniffImage, type ImageKind, type ProcessedImage } from '../storage/image.util';
import { removePrivateData } from '../storage/private-data.util';
import { StorageService } from '../storage/storage.service';
import { displayOf, imageOptions, MAX_SIDE, renditionOf, type Display, type DisplaySettings } from './display';
import { pictureUrl } from './picture-url';

/** Next to the main picture, which is the first one. */
const MAX_SUPPORTING = 4;
const MAX_IMAGES = 1 + MAX_SUPPORTING;
/** Of work with a locked original we only ever get a small copy. */
const LOCKED_MAX_SIDE = 1200;
/** Prepared pictures above this are compressed after all, so pages stay quick. */
const AS_IS_MAX_BYTES = 3 * 1024 * 1024;
/** Copies made before the full photo was kept can only be changed when they have no mark in them. */
export const canAdjust = (i: { masterPath: string | null; rendition: string | null }) => !!i.masterPath || !i.rendition || i.rendition.endsWith(':NONE');

/**
 * Pictures of an artwork. A copy of at most 2000 px is kept privately, never the artist's original; visitors get a copy in the size
 * and with the watermark the artist chose, which is made again whenever that choice changes.
 */
@Injectable()
export class ArtworkPicturesService {
  private readonly logger = new Logger(ArtworkPicturesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async add(artworkId: string, files: Express.Multer.File[]): Promise<void> {
    if (!files?.length) throw new BadRequestException('Choose at least one image');
    const kinds = files.map((f) => assertImage(f));
    const { artwork, display, open } = await this.load(artworkId);
    const maxSide = artwork.original ? LOCKED_MAX_SIDE : MAX_SIDE;
    const count = artwork.images.length;
    if (count + files.length > MAX_IMAGES) throw new BadRequestException(`An artwork has one main picture and at most ${MAX_SUPPORTING} supporting pictures. Remove some first.`);
    const position = Math.max(-1, ...artwork.images.map((i) => i.position)) + 1;

    for (const [i, file] of files.entries()) {
      const id = randomUUID();
      const stored: string[] = [];
      try {
        const { buffer: full, kind } = await this.keepable(file.buffer, kinds[i], maxSide);
        const copy = await this.publicCopy(full, display);
        stored.push(copy.path);
        const { path: masterPath } = await this.storage.upload('masters', EXT_FOR[kind], full, MIME_FOR[kind]);
        stored.push(masterPath);
        await this.prisma.artworkImage.create({ data: { id, artworkId, ...copy, url: pictureUrl(id, copy.path, open), masterPath, position: position + i } });
      } catch (err) {
        this.logger.warn(`picture not added to ${artworkId}: ${(err as Error).message}`);
        await this.storage.remove(stored);
        throw new BadRequestException('One of the images could not be processed. Try a different file.');
      }
    }
  }

  /** The copy visitors would get with these settings. Nothing is stored. Without a file: of a picture already uploaded. */
  async preview(user: AuthUser, settings: DisplaySettings, paid: boolean, source: Express.Multer.File | { imageId: string }): Promise<Buffer> {
    let full: Buffer;
    if ('imageId' in source) {
      const image = await this.prisma.artworkImage.findFirst({ where: { id: source.imageId, artwork: { artistId: user.id } } });
      if (!image) throw new NotFoundException('Picture not found');
      full = await this.storage.read(canAdjust(image) ? (image.masterPath ?? image.path) : image.path);
    } else {
      assertImage(source);
      full = source.buffer;
    }
    try {
      return (await this.make(full, displayOf(settings, user.username, paid))).buffer;
    } catch {
      throw new BadRequestException('This picture could not be read. Try a different file.');
    }
  }

  /** Makes the public copies again where they no longer match the artwork's settings. Also call it when its status changes. */
  async refresh(artworkId: string): Promise<void> {
    // Two saves at once: look again until the pictures match the settings that were saved last.
    for (let pass = 0; pass < 4; pass++) if (!(await this.refreshOnce(artworkId))) return;
  }

  /** Returns whether anything had to be made again. */
  private async refreshOnce(artworkId: string): Promise<boolean> {
    const { artwork, display, open } = await this.load(artworkId);
    const wanted = renditionOf(display);
    let worked = false;
    for (const image of artwork.images) {
      if (image.rendition === wanted || !canAdjust(image)) {
        await this.switchOpen(artworkId, image, open);
        continue;
      }
      worked = true;
      const stored: string[] = [];
      try {
        let masterPath = image.masterPath;
        const full = await this.storage.read(masterPath ?? image.path);
        if (!masterPath) {
          // From before the full photo was kept: the copy on the site is the best there is.
          masterPath = (await this.storage.upload('masters', 'webp', full, 'image/webp')).path;
          stored.push(masterPath);
        }
        const copy = await this.publicCopy(full, display);
        stored.push(copy.path);
        // Only if nobody changed or removed it in the meantime.
        if (!(await this.setUrl(artworkId, image, { ...copy, url: pictureUrl(image.id, copy.path, open), masterPath }))) {
          await this.storage.remove(stored);
          continue;
        }
        await this.storage.remove([image.path]);
      } catch (err) {
        // Another save replaced or removed this picture while it was being read.
        if (!(await this.prisma.artworkImage.count({ where: { id: image.id, path: image.path } }))) {
          await this.storage.remove(stored);
          continue;
        }
        this.logger.warn(`picture ${image.id} not refreshed: ${(err as Error).message}`);
        await this.storage.remove(stored);
        throw new BadRequestException('Your changes are saved, but a picture could not be updated to the new size or watermark. Save again to retry.');
      }
    }
    return worked;
  }

  /** Same picture, but whether it is a normal image may have changed, and its address with it. */
  private async switchOpen(artworkId: string, image: { id: string; path: string; url: string }, open: boolean): Promise<void> {
    const url = pictureUrl(image.id, image.path, open);
    if (url === image.url) return;
    if (open) {
      await this.setUrl(artworkId, image, { url });
      return;
    }
    // Closed again: links people saved must stop working now, so the file gets a new name.
    const { path } = await this.storage.upload('artworks', 'webp', await this.storage.read(image.path), 'image/webp');
    const done = await this.setUrl(artworkId, image, { path, url: pictureUrl(image.id, path, false) });
    await this.storage.remove([done ? image.path : path]);
  }

  /** Changes a picture and, together with it, its address in past orders. False when it was replaced in the meantime. */
  private setUrl(artworkId: string, image: { id: string; path: string; url: string }, data: Prisma.ArtworkImageUpdateManyMutationInput & { url: string }) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.artworkImage.updateMany({ where: { id: image.id, path: image.path }, data });
      if (count) await tx.orderItem.updateMany({ where: { artworkId, imageUrl: image.url }, data: { imageUrl: data.url } });
      return count > 0;
    });
  }

  /** Once it is checked, nothing without a watermark is kept of work whose original is locked. */
  async dropClean(artworkId: string): Promise<void> {
    const images = await this.prisma.artworkImage.findMany({ where: { artworkId, masterPath: { not: null }, artwork: { original: { isNot: null } } }, select: { id: true, masterPath: true } });
    for (const { id, masterPath } of images) {
      const { count } = await this.prisma.artworkImage.updateMany({ where: { id, masterPath }, data: { masterPath: null } });
      if (count) await this.storage.remove([masterPath]);
    }
  }

  /** The pictures before our watermark, for the AI check: the mark hides what it looks for. */
  async readersWithoutMark(artworkId: string): Promise<(() => Promise<Buffer>)[]> {
    const images = await this.prisma.artworkImage.findMany({ where: { artworkId }, orderBy: { position: 'asc' }, select: { masterPath: true, path: true } });
    return images.map((i) => () => this.storage.read(i.masterPath ?? i.path));
  }

  /** Bytes of the picture as shown. `open`: as a normal image file, only when the artist allows downloads. */
  async show(imageId: string, open: boolean, viewer?: AuthUser): Promise<Buffer> {
    const image = await this.prisma.artworkImage.findUnique({
      where: { id: imageId },
      select: {
        path: true,
        artworkId: true,
        artwork: {
          select: {
            status: true, freeDownload: true, artistId: true,
            artist: { select: { isActive: true } },
            listings: { where: { type: 'DIGITAL', isActive: true }, select: { id: true } },
            original: { select: { id: true } },
          },
        },
      },
    });
    if (!image) throw new NotFoundException('Picture not found');
    const art = image.artwork;
    if (open && (art.status !== 'PUBLISHED' || !art.freeDownload || art.listings.length || art.original)) throw new NotFoundException('Picture not found');
    const visible =
      (art.status === 'PUBLISHED' && art.artist.isActive) ||
      (!!viewer &&
        (art.artistId === viewer.id ||
          isStaff(viewer.role) ||
          // Buyers keep seeing what they ordered.
          !!(await this.prisma.orderItem.findFirst({ where: { artworkId: image.artworkId, order: { buyerId: viewer.id } }, select: { id: true } }))));
    if (!visible) throw new NotFoundException('Picture not found');
    return this.storage.read(image.path);
  }

  /** The picture visitors see, as a JPEG to keep. Only when the artist allows it. */
  async download(artworkId: string, imageId: string, viewer?: AuthUser): Promise<{ buffer: Buffer; filename: string }> {
    const image = await this.prisma.artworkImage.findFirst({
      where: { id: imageId, artworkId },
      select: {
        path: true,
        artwork: {
          select: {
            slug: true, status: true, isMature: true, freeDownload: true, artistId: true,
            artist: { select: { isActive: true } },
            listings: { where: { type: 'DIGITAL', isActive: true }, select: { id: true } },
            original: { select: { id: true } },
          },
        },
      },
    });
    const art = image?.artwork;
    const open = art?.status === 'PUBLISHED' && art.artist.isActive && (!art.isMature || !!viewer);
    const mine = !!viewer && (art?.artistId === viewer.id || can(viewer, 'artworks'));
    if (!image || !art || !art.freeDownload || art.listings.length || art.original || (!open && !mine)) throw new NotFoundException('No download is available for this artwork');
    const buffer = await sharp(await this.storage.read(image.path)).flatten({ background: '#ffffff' }).jpeg({ quality: 92 }).toBuffer();
    return { buffer, filename: `${art.slug}.jpg` };
  }

  /** A file for buyers, without the photo's hidden data. Also cleans files stored before that was done on upload. */
  async readForBuyer(path: string): Promise<Buffer> {
    const file = await this.storage.read(path);
    const kind = sniffImage(file);
    return kind ? removePrivateData(file, kind) : file;
  }

  /** What is kept to make copies from. The site sends at most `maxSide`; anything larger is made smaller before it is stored. */
  private async keepable(file: Buffer, kind: ImageKind, maxSide: number): Promise<{ buffer: Buffer; kind: ImageKind }> {
    const { width, height } = await imageSize(file);
    if (Math.max(width, height) <= maxSide) return { buffer: await removePrivateData(file, kind), kind };
    return { buffer: (await processPublicImage(file, { maxSize: maxSide, quality: 95 })).buffer, kind: 'webp' };
  }

  private async make(full: Buffer, d: Display): Promise<ProcessedImage> {
    // A prepared WebP that fits is shown byte for byte; other kinds are only saved as WebP.
    if (d.asIs && sniffImage(full) === 'webp' && full.length <= AS_IS_MAX_BYTES) {
      const { width, height } = await imageSize(full);
      if (Math.max(width, height) <= d.size) return { buffer: await removePrivateData(full, 'webp'), width, height, contentType: 'image/webp', ext: 'webp' };
    }
    return processPublicImage(full, imageOptions(d));
  }

  private async publicCopy(full: Buffer, d: Display) {
    const img = await this.make(full, d);
    const { path } = await this.storage.upload('artworks', img.ext, img.buffer, img.contentType);
    return { path, width: img.width, height: img.height, rendition: renditionOf(d) };
  }

  private async load(id: string) {
    const artwork = await this.prisma.artwork.findUniqueOrThrow({
      where: { id },
      include: {
        images: { orderBy: { position: 'asc' } },
        artist: { select: { username: true } },
        listings: { where: { type: 'DIGITAL', isActive: true }, select: { id: true } },
        original: { select: { id: true } },
      },
    });
    const paid = artwork.listings.length > 0 || !!artwork.original;
    const display = displayOf(artwork, artwork.artist.username, paid);
    return { artwork, display, open: artwork.freeDownload && !paid && artwork.status === 'PUBLISHED' };
  }
}
