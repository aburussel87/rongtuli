import { DeleteObjectsCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import type { EnvironmentVariables } from '../config/env.validation';

/**
 * One folder per kind of image. Public folders are served straight from the bucket's public URL;
 * private ones (artworks, paid originals, commission files) are only handed out by the API after an access check.
 */
export const PUBLIC_FOLDERS = ['avatars', 'banners', 'ads'] as const;
export const PRIVATE_FOLDERS = [
  'artworks',
  'downloads',
  'masters',
  'originals',
  'messages',
  'evidence',
  'commissions/references',
  'commissions/sketches',
  'commissions/previews',
  'commissions/finals',
] as const;
export type PublicFolder = (typeof PUBLIC_FOLDERS)[number];
export type PrivateFolder = (typeof PRIVATE_FOLDERS)[number];
export type Folder = PublicFolder | PrivateFolder;

const PRIVATE_PREFIX = 'private/';
const isPrivateKey = (key: string) => key.startsWith(PRIVATE_PREFIX);
const isPublicFolder = (f: Folder): f is PublicFolder => (PUBLIC_FOLDERS as readonly string[]).includes(f);

/** Cloudflare R2 (S3 API). Nothing is written to local disk. */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3: S3Client;
  private readonly publicBucket: string;
  private readonly privateBucket: string;
  private readonly publicBase: string;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    this.s3 = new S3Client({
      region: config.get('S3_REGION', { infer: true }),
      endpoint: config.get('S3_ENDPOINT', { infer: true }),
      credentials: {
        accessKeyId: config.get('S3_ACCESS_KEY_ID', { infer: true }),
        secretAccessKey: config.get('S3_SECRET_ACCESS_KEY', { infer: true }),
      },
      // R2 doesn't support the newer default checksum headers on every operation.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      // Never let a stalled R2 call hang a request: fail fast and let the user retry.
      requestHandler: { connectionTimeout: 5_000, requestTimeout: 30_000 },
      maxAttempts: 2,
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
    this.publicBucket = config.get('S3_BUCKET_NAME', { infer: true });
    this.privateBucket = config.get('S3_PRIVATE_BUCKET_NAME', { infer: true }) ?? this.publicBucket;
    this.publicBase = config.get('S3_PUBLIC_URL', { infer: true }).replace(/\/+$/, '');
  }

  /** Startup check: warns instead of crashing, so a storage outage doesn't take the API down. */
  async onModuleInit(): Promise<void> {
    for (const bucket of new Set([this.publicBucket, this.privateBucket])) {
      try {
        await this.s3.send(new HeadBucketCommand({ Bucket: bucket }));
      } catch (err) {
        this.logger.warn(`R2 bucket "${bucket}" is not reachable: ${(err as Error).name}`);
      }
    }
    if (this.privateBucket === this.publicBucket) {
      this.logger.log('Private files share the public bucket under private/. Block that prefix at the edge or set S3_PRIVATE_BUCKET_NAME.');
    }
  }

  /** Server-generated key: [private/]<folder>/<yyyy>/<mm>/<uuid>.<ext>. Never uses the client's file name. */
  key(folder: Folder, ext: string): string {
    const now = new Date();
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const base = `${folder}/${now.getUTCFullYear()}/${mm}/${randomUUID()}.${ext.replace(/[^a-z0-9]/gi, '')}`;
    return isPublicFolder(folder) ? base : `${PRIVATE_PREFIX}${base}`;
  }

  async upload(folder: Folder, ext: string, buffer: Buffer, contentType: string): Promise<{ path: string; publicUrl: string | null }> {
    const path = this.key(folder, ext);
    const priv = isPrivateKey(path);
    await this.s3.send(
      new PutObjectCommand({
        Bucket: priv ? this.privateBucket : this.publicBucket,
        Key: path,
        Body: buffer,
        ContentType: contentType,
        // Keys are never reused, so public objects can be cached forever.
        CacheControl: priv ? 'private, no-store' : 'public, max-age=31536000, immutable',
      }),
    );
    return { path, publicUrl: priv ? null : this.publicUrl(path) };
  }

  publicUrl(path: string): string {
    if (isPrivateKey(path)) throw new Error('Private objects have no public URL');
    return `${this.publicBase}/${path}`;
  }

  /**
   * Bytes of a private object, streamed by the API after its access check. Streaming (instead of
   * redirecting to a signed URL) keeps object keys out of the browser.
   */
  async privateDownload(path: string): Promise<{ buffer: Buffer }> {
    if (!isPrivateKey(path)) throw new Error('Not a private object');
    return { buffer: await this.read(path) };
  }

  /** Bytes of any stored object, for work inside the API. */
  async read(path: string): Promise<Buffer> {
    const get = async (Bucket: string) => Buffer.from(await (await this.s3.send(new GetObjectCommand({ Bucket, Key: path }))).Body!.transformToByteArray());
    if (!isPrivateKey(path)) return get(this.publicBucket);
    try {
      return await get(this.privateBucket);
    } catch (err) {
      // Stored before there was a private bucket and not moved yet (npm run storage:make-private).
      if ((err as Error).name === 'NoSuchKey' && this.privateBucket !== this.publicBucket) return get(this.publicBucket);
      throw err;
    }
  }

  /**
   * Best-effort delete, called after the DB change commits. The DB is the source of truth; an
   * orphaned object is harmless, a dangling DB row is not.
   */
  async remove(paths: (string | null | undefined)[]): Promise<void> {
    const list = paths.filter((p): p is string => !!p);
    for (const bucket of new Set([this.publicBucket, this.privateBucket])) {
      // The public bucket may still hold private files that were not moved yet.
      const keys = bucket === this.publicBucket ? list : list.filter(isPrivateKey);
      if (!keys.length) continue;
      try {
        await this.s3.send(
          new DeleteObjectsCommand({
            Bucket: bucket,
            Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
          }),
        );
      } catch (err) {
        this.logger.warn(`Storage delete failed: ${(err as Error).message}`);
      }
    }
  }
}
