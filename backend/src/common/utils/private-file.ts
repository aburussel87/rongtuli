import { StreamableFile } from '@nestjs/common';
import type { Response } from 'express';

export interface PrivateFile {
  buffer: Buffer;
  name: string;
  contentType: string;
  isImage: boolean;
}

/** Streams a file from private storage: photos open in the page, anything else is only ever downloaded. */
export function sendPrivateFile(res: Response, file: PrivateFile): StreamableFile {
  const name = encodeURIComponent(file.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);
  res.setHeader('Content-Type', file.contentType);
  res.setHeader('Content-Disposition', `${file.isImage ? 'inline' : 'attachment'}; filename*=UTF-8''${name}`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // A file never changes; the browser may keep it for a while, shared caches may not.
  res.setHeader('Cache-Control', 'private, max-age=3600');
  return new StreamableFile(file.buffer);
}
