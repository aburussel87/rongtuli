import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../config/env.validation';
import { TtlCache } from '../common/utils/ttl-cache';

/** Understands many languages, so a search in Bangla finds work described in English. */
export const EMBEDDING_MODEL = '@cf/baai/bge-m3';
const DIMENSIONS = 1024;
/** A search waits this long for the model, then goes on with text matching only. */
const QUERY_TIMEOUT_MS = 2_000;
const INDEX_TIMEOUT_MS = 30_000;
/** After a failure (offline, daily free limit used up), searches skip the model for this long. */
const PAUSE_MS = 60_000;

/**
 * Turns text into vectors that are close together when the meaning is close, using Cloudflare
 * Workers AI. Off until CLOUDFLARE_AI_TOKEN is set. Vectors are returned as pgvector text: "[1,2,3]".
 */
@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name);
  private readonly token?: string;
  private readonly url: string;
  private readonly queries = new TtlCache<string>(60 * 60_000, 500);
  private pausedUntil = 0;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    this.token = config.get('CLOUDFLARE_AI_TOKEN', { infer: true });
    // R2's endpoint is https://<account id>.r2.cloudflarestorage.com, so the account is already known.
    const account = config.get('S3_ACCOUNT_ID', { infer: true }) ?? new URL(config.get('S3_ENDPOINT', { infer: true })).hostname.split('.')[0];
    this.url = `https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${EMBEDDING_MODEL}`;
    if (this.token) this.logger.log('Search by meaning on (Cloudflare Workers AI)');
  }

  get enabled(): boolean {
    return !!this.token;
  }

  /** The vector for a search, or null when search by meaning is off or unavailable. Never throws. */
  async query(text: string): Promise<string | null> {
    if (!this.enabled || Date.now() < this.pausedUntil) return null;
    const key = text.trim().toLowerCase().replace(/\s+/g, ' ');
    try {
      return await this.queries.get(key, async () => (await this.request([key], QUERY_TIMEOUT_MS))[0]);
    } catch (err) {
      this.pausedUntil = Date.now() + PAUSE_MS;
      this.logger.warn(`Search by meaning paused for a minute: ${(err as Error).message}`);
      return null;
    }
  }

  /** Vectors for artwork texts, in the same order. */
  documents(texts: string[]): Promise<string[]> {
    return this.request(texts, INDEX_TIMEOUT_MS);
  }

  private async request(texts: string[], timeoutMs: number): Promise<string[]> {
    const res = await fetch(this.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: texts }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`Cloudflare answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = ((await res.json()) as { result?: { data?: number[][] } }).result?.data;
    if (data?.length !== texts.length || data.some((v) => v.length !== DIMENSIONS)) throw new Error('Cloudflare sent an unexpected answer');
    return data.map((v) => `[${v.join(',')}]`);
  }
}
