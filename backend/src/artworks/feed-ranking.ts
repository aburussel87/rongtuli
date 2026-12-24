/**
 * How the home feed is ordered, in the style of Facebook's: collect the posts someone could see,
 * read the signals about each, turn them into one score, then spread artists and suggestions out.
 * Pure functions with no database, so the numbers are easy to read and tune.
 */

export interface FeedCandidate {
  id: string;
  artistId: string;
  category: string;
  tags: string[];
  publishedAt: Date;
  likes: number;
  comments: number;
  saves: number;
}

/** What we know about the person looking. Everything is empty for a signed-out visitor. */
export interface FeedTaste {
  viewerId?: string;
  follows: Set<string>;
  /** How much they deal with each artist: likes, saves, comments, chats, orders (weighted). */
  artistPoints: Map<string, number>;
  /** Share (0–1) of their likes and saves in each category, and with each tag. */
  categories: Map<string, number>;
  tags: Map<string, number>;
  /** How many people they follow liked each artwork. */
  likedByFollowed: Map<string, number>;
  /** Artworks they already liked or saved. */
  reacted: Set<string>;
  /** First 8 characters of the ids of artworks this device already showed them. */
  seen: Set<string>;
}

export const noTaste = (): FeedTaste => ({
  follows: new Set(),
  artistPoints: new Map(),
  categories: new Map(),
  tags: new Map(),
  likedByFollowed: new Map(),
  reacted: new Set(),
  seen: new Set(),
});

/** What each action towards an artist says about interest in them. */
export const ACTION_POINTS = { like: 1, save: 2, comment: 3, chat: 4, buy: 6 } as const;

export const SEEN_KEY_LENGTH = 8;
const DAY = 86_400_000;
const FOLLOWED = 4;
const SEEN = 0.4;
const REACTED = 0.6;
const OWN_OLD = 0.3;
/** After this many posts in a row from followed artists comes one suggestion. */
const FOLLOWED_IN_A_ROW = 3;

export function score(c: FeedCandidate, t: FeedTaste, now: number, load: string): number {
  // 1. Relationship: following someone, and how much you deal with them.
  const relationship = (t.follows.has(c.artistId) ? FOLLOWED : 0) + 1.2 * Math.log1p(t.artistPoints.get(c.artistId) ?? 0);
  // 2. Taste: the kind of art you like and save.
  const tagMatch = Math.min(1, c.tags.reduce((sum, tag) => sum + (t.tags.get(tag) ?? 0), 0));
  const taste = 1.5 * (t.categories.get(c.category) ?? 0) + tagMatch;
  // 3. Popularity. Logarithmic, so a hit can't drown out everything else.
  const popularity = 0.6 * Math.log1p(c.likes + 2 * c.comments + 3 * c.saves);
  // 4. People you follow liked it.
  const social = Math.min(3, t.likedByFollowed.get(c.id) ?? 0) * 0.7;
  // 5. Freshness: about half after 10 days, and never quite zero.
  const age = Math.max(0, now - c.publishedAt.getTime()) / DAY;
  const freshness = 0.08 + 0.92 / (1 + age / 9);

  let s = (1 + relationship + taste + popularity + social) * freshness;
  // Already shown or already reacted to: give other work a turn.
  if (t.seen.has(c.id.slice(0, SEEN_KEY_LENGTH))) s *= SEEN;
  if (t.reacted.has(c.id)) s *= REACTED;
  // Your own work is on top while new, then steps back.
  if (c.artistId === t.viewerId) s = age < 1 ? s + FOLLOWED : s * OWN_OLD;
  return s * jitter(load && load + c.id);
}

/** Artwork ids, best first, without one artist or only followed artists filling the screen. */
export function rankFeed(candidates: FeedCandidate[], t: FeedTaste, now = Date.now(), load = ''): string[] {
  const left = candidates.map((c) => ({ c, s: score(c, t, now, load) })).sort((a, b) => b.s - a.s);
  const isSuggestion = (c: FeedCandidate) => c.artistId !== t.viewerId && !t.follows.has(c.artistId);
  const out: FeedCandidate[] = [];
  let run = 0;
  while (left.length) {
    const recent = out.slice(-3).map((c) => c.artistId);
    const suggestionDue = t.follows.size > 0 && run >= FOLLOWED_IN_A_ROW && left.some((x) => isSuggestion(x.c));
    let best = -1;
    let bestScore = -1;
    for (let i = 0; i < left.length; i++) {
      const { c, s } = left[i];
      // Sorted, and the steps below only lower a score: nothing further down can win.
      if (s <= bestScore) break;
      if (suggestionDue && !isSuggestion(c)) continue;
      // The same artist again soon counts for less each time.
      const adjusted = s * 0.45 ** recent.filter((id) => id === c.artistId).length;
      if (adjusted > bestScore) [best, bestScore] = [i, adjusted];
    }
    const [{ c }] = left.splice(best, 1);
    run = isSuggestion(c) ? 0 : run + 1;
    out.push(c);
  }
  return out.map((c) => c.id);
}

/** ±10%, fixed for one visit, so close calls come out differently each time the feed is opened. */
function jitter(key: string): number {
  if (!key) return 1;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return 0.9 + ((h >>> 0) / 2 ** 32) * 0.2;
}
