import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { EmbeddingsService } from './embeddings.service';
import { searchWords } from './search-words';

/** How alike a misspelt word must be to count as a match (0 to 1): "watrcolor" finds "watercolor", "car" doesn't find "cat". */
const MIN_WORD = 0.45;
/** How close in meaning a work must be to be shown without matching any text (0 to 1). */
const MIN_MEANING = 0.5;
const MAX_ARTWORKS = 500;

/** Matches by id, with a score: higher is better. */
export type SearchScores = Map<string, number>;

/**
 * Typo-tolerant search in Postgres (pg_trgm), plus search by meaning (pgvector) when a Cloudflare
 * AI token is set. The matching rules are SQL functions, see migration 20261225000000_sessions_and_search.
 */
@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbeddingsService,
  ) {}

  /** Published artworks matching a search. Callers still apply their own filters, such as mature work. */
  async artworks(query: string): Promise<SearchScores> {
    const words = searchWords(query);
    if (!words.length) return new Map();
    const meaning = await this.embeddings.query(query);
    const rows = await this.prisma.$queryRaw<{ id: string; score: number }[]>`
      SELECT id, score FROM search_artworks(${words}::text[], ${meaning}::text, ${MIN_WORD}::real, ${MIN_MEANING}::real, ${MAX_ARTWORKS}::int)`;
    return new Map(rows.map((r) => [r.id, r.score]));
  }

  /** Open accounts whose name or username matches a search. */
  async people(query: string, { withLocation = false, limit = 200 } = {}): Promise<SearchScores> {
    const words = searchWords(query);
    if (!words.length) return new Map();
    const rows = await this.prisma.$queryRaw<{ id: string; score: number }[]>`
      SELECT id, score FROM search_people(${words}::text[], ${MIN_WORD}::real, ${withLocation}::boolean, ${limit}::int)`;
    return new Map(rows.map((r) => [r.id, r.score]));
  }
}
