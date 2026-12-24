import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { EMBEDDING_MODEL, EmbeddingsService } from './embeddings.service';

const BATCH = 25;
/** Per run (every 5 minutes), so a large backlog is spread out. */
const MAX_BATCHES = 10;

interface Pending {
  id: string;
  title: string;
  description: string | null;
  medium: string;
  category: string;
  tags: string[];
  hash: string | null;
}

const textOf = (a: Pending) =>
  [a.title, a.category.replace(/_/g, ' ').toLowerCase(), a.medium, a.tags.join(', '), a.description?.slice(0, 1000)].filter(Boolean).join('. ');

/** Keeps the vectors of published artworks up to date. Run by the timed jobs. */
@Injectable()
export class SearchIndexService {
  private readonly logger = new Logger(SearchIndexService.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbeddingsService,
  ) {}

  /** Never throws: search still matches text when the vectors are out of date. */
  async refresh(): Promise<void> {
    if (!this.embeddings.enabled || this.running) return;
    this.running = true;
    try {
      let done = 0;
      for (let i = 0; i < MAX_BATCHES; i++) {
        const batch = await this.nextBatch();
        done += batch.updated;
        if (batch.seen < BATCH) break;
      }
      if (done) this.logger.log(`Search vectors updated for ${done} artwork(s)`);
    } catch (err) {
      this.logger.warn(`Search vectors not updated: ${(err as Error).message}`);
    } finally {
      this.running = false;
    }
  }

  private async nextBatch(): Promise<{ seen: number; updated: number }> {
    const now = new Date();
    const rows = await this.prisma.$queryRaw<Pending[]>`
      SELECT a.id, a.title, a.description, a.medium, a.category::text AS category, a.tags, e.content_hash AS hash
      FROM artworks a
      LEFT JOIN artwork_embeddings e ON e.artwork_id = a.id
      WHERE a.status = 'PUBLISHED' AND (e.artwork_id IS NULL OR a.updated_at > e.checked_at)
      ORDER BY a.updated_at
      LIMIT ${BATCH}`;
    const items = rows.map((r) => {
      const text = textOf(r);
      return { id: r.id, text, hash: createHash('sha256').update(`${EMBEDDING_MODEL}\n${text}`).digest('hex'), before: r.hash };
    });

    // Price and stock changes also touch the artwork; the text is only sent again when it changed.
    const same = items.filter((i) => i.before === i.hash);
    if (same.length) {
      await this.prisma.artworkEmbedding.updateMany({ where: { artworkId: { in: same.map((i) => i.id) } }, data: { checkedAt: now } });
    }
    const changed = items.filter((i) => i.before !== i.hash);
    const vectors = changed.length ? await this.embeddings.documents(changed.map((i) => i.text)) : [];
    for (const [i, item] of changed.entries()) {
      await this.prisma.$executeRaw`SELECT save_artwork_embedding(${item.id}::uuid, ${item.hash}, ${vectors[i]}, ${now})`;
    }
    return { seen: rows.length, updated: changed.length };
  }
}
