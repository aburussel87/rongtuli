import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { extname } from 'node:path';
import { PrismaService } from '../database/prisma.service';
import { imageSize, MIME_FOR, processPublicImage, sniffImage, type ImageKind } from '../storage/image.util';
import { StorageService } from '../storage/storage.service';

/** Documents, artwork files, audio and video. No programs or web pages; files are only ever downloaded, never opened by the site. */
const FILE_TYPES = new Set(
  'pdf txt csv rtf doc docx xls xlsx ppt pptx odt ods odp zip rar 7z psd psb ai eps indd afdesign afphoto kra clip procreate tif tiff heic heif mp3 m4a wav ogg mp4 mov webm'.split(' '),
);
const PHOTO_MAX_SIDE = 2000;

export type NewAttachment = Omit<Prisma.MessageAttachmentCreateWithoutMessageInput, 'position'>;

/** Photos and files sent in chats. Kept private: streamed by the API to people in the chat only. */
@Injectable()
export class MessageFilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /** Checks every file first, then stores them. On failure nothing is left behind. Evidence in cases uses this too. */
  async store(files: Express.Multer.File[], folder: 'messages' | 'evidence' = 'messages'): Promise<NewAttachment[]> {
    const ready = await Promise.all(files.map((f) => this.prepare(f)));
    const stored: NewAttachment[] = [];
    try {
      for (const { ext, buffer, contentType, ...rest } of ready) {
        const { path } = await this.storage.upload(folder, ext, buffer, contentType);
        stored.push({ ...rest, path, size: buffer.length });
      }
      return stored;
    } catch (err) {
      await this.discard(stored);
      throw err;
    }
  }

  discard(files: { path: string }[]): Promise<void> {
    return this.storage.remove(files.map((f) => f.path));
  }

  /** Erases what a deleted message said, with its files and reactions. */
  async erase(messageId: string): Promise<void> {
    const files = await this.prisma.messageAttachment.findMany({ where: { messageId }, select: { path: true } });
    await this.prisma.$transaction([
      this.prisma.message.updateMany({ where: { id: messageId }, data: { body: '' } }),
      this.prisma.messageAttachment.deleteMany({ where: { messageId } }),
      this.prisma.messageReaction.deleteMany({ where: { messageId } }),
    ]);
    await this.discard(files);
  }

  /** A file of a chat; the caller has checked that the person may see the chat. */
  async open(conversationId: string, id: string, evenDeleted: boolean) {
    const a = await this.prisma.messageAttachment.findFirst({ where: { id, message: { conversationId, ...(evenDeleted ? {} : { deletedAt: null }) } } });
    if (!a) throw new NotFoundException('File not found');
    return this.read(a);
  }

  /** The caller has checked that the person may see it. */
  async read(a: Pick<NewAttachment, 'path' | 'name' | 'kind'>) {
    const { buffer } = await this.storage.privateDownload(a.path);
    const kind = a.kind === 'IMAGE' ? sniffImage(buffer) : null;
    return { buffer, name: a.name, contentType: kind ? MIME_FOR[kind] : 'application/octet-stream', isImage: !!kind };
  }

  private async prepare(file: Express.Multer.File) {
    const name = cleanName(file.originalname);
    const kind = sniffImage(file.buffer);
    if (kind) return { kind: 'IMAGE' as const, ...(await this.photo(file.buffer, kind, name)) };
    const ext = extname(name).slice(1).toLowerCase();
    if (!FILE_TYPES.has(ext)) throw new BadRequestException(`“${name}” can't be sent. Try a photo, PDF, document or ZIP.`);
    return { kind: 'FILE' as const, name, ext, buffer: file.buffer, contentType: 'application/octet-stream' };
  }

  /** Photos are re-encoded, which also removes the location a phone stores in them. GIFs stay as they are, to keep moving. */
  private async photo(buffer: Buffer, kind: ImageKind, name: string) {
    try {
      if (kind === 'gif') return { name, ext: 'gif', buffer, contentType: MIME_FOR.gif, ...(await imageSize(buffer)) };
      const img = await processPublicImage(buffer, { maxSize: PHOTO_MAX_SIDE });
      const base = name.slice(0, name.length - extname(name).length) || 'photo';
      return { name: `${base}.webp`, ext: img.ext, buffer: img.buffer, contentType: img.contentType, width: img.width, height: img.height };
    } catch {
      throw new BadRequestException(`“${name}” couldn't be read. It may be damaged.`);
    }
  }
}

/** The sender's file name, readable (uploads arrive as latin1 bytes) and safe to show and download. */
function cleanName(raw: string): string {
  const utf8 = Buffer.from(raw, 'latin1').toString('utf8');
  const name = (utf8.includes('\uFFFD') ? raw : utf8)
    .replace(/^.*[\\/]/, '')
    // Control characters, and the invisible ones that can reverse text to disguise a file type.
    .replace(/[\p{Cc}\p{Cf}"<>|:*?]/gu, '')
    .trim();
  const ext = extname(name).slice(0, 12);
  return `${name.slice(0, name.length - extname(name).length).slice(0, 120) || 'file'}${ext}`;
}
