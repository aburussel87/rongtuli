/**
 * Ranking for "find someone to message", in the style of Messenger/Instagram search:
 * how well the name matches is weighed together with how close the person is to you
 * (people you chat with, follow or who follow you come first), then how well known they are.
 * Pure functions, so the scoring is easy to test and tune.
 */

export interface Candidate {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  followers: number;
  lastLoginAt: Date | null;
}

export interface Ties {
  /** Last message time per person you have a direct or commission chat with. */
  chattedAt: Map<string, Date>;
  following: Set<string>;
  followers: Set<string>;
}

export type Reason = 'chatted' | 'mutual' | 'following' | 'follows_you' | null;

const DAY = 86_400_000;

/** Lowercase, no accents, no leading @, single spaces. */
export function normalize(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export const tokens = (q: string) => normalize(q).split(' ').filter(Boolean);

/** 0 when the name doesn't match every word of the query; otherwise higher is a better match. */
export function textScore(c: Pick<Candidate, 'username' | 'displayName'>, query: string): number {
  const q = normalize(query);
  const parts = tokens(query);
  if (!q || !parts.length) return 0;
  const user = normalize(c.username);
  const name = normalize(c.displayName);
  const words = [...name.split(/[\s._-]+/), ...user.split(/[._-]+/)].filter(Boolean);

  // Every query word must appear somewhere, or it isn't a match at all.
  if (!parts.every((t) => user.includes(t) || name.includes(t))) return 0;

  if (user === q) return 100;
  if (name === q) return 95;
  if (user.startsWith(q)) return 80 - Math.min(10, user.length - q.length); // shorter = closer
  if (name.startsWith(q)) return 75;
  // "ja sm" finds "Jane Smith": each query word starts some word of the name.
  if (parts.every((t) => words.some((w) => w.startsWith(t)))) return 60;
  if (user.includes(q)) return 40;
  return 25; // each word appears, but only mid-word
}

export function socialScore(c: Candidate, ties: Ties, now = Date.now()): { score: number; reason: Reason } {
  let score = 0;
  let reason: Reason = null;
  const chatted = ties.chattedAt.get(c.id);
  const iFollow = ties.following.has(c.id);
  const followsMe = ties.followers.has(c.id);

  if (chatted) {
    // Recent chats count most and fade over about a month.
    score += 45 + 25 * Math.exp(-(now - chatted.getTime()) / (30 * DAY));
    reason = 'chatted';
  }
  if (iFollow && followsMe) {
    score += 40;
    reason ??= 'mutual';
  } else if (iFollow) {
    score += 25;
    reason ??= 'following';
  } else if (followsMe) {
    score += 15;
    reason ??= 'follows_you';
  }
  // Well-known accounts edge ahead of strangers with the same name, without drowning out friends.
  score += Math.min(12, 4 * Math.log10(1 + c.followers));
  if (c.lastLoginAt && now - c.lastLoginAt.getTime() < 14 * DAY) score += 3;
  return { score, reason };
}

/** `similar`: how close misspelt matches are (0 to 1), by person. */
export function rank(candidates: Candidate[], query: string, ties: Ties, limit: number, similar = new Map<string, number>()) {
  const now = Date.now();
  const seen = new Set<string>();
  const scored: { c: Candidate; total: number; reason: Reason }[] = [];
  for (const c of candidates) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    // A misspelt name still counts, but below every name that really contains the query.
    const text = textScore(c, query) || 20 * (similar.get(c.id) ?? 0);
    if (!text) continue;
    const social = socialScore(c, ties, now);
    scored.push({ c, total: text + social.score, reason: social.reason });
  }
  scored.sort((a, b) => b.total - a.total || a.c.username.localeCompare(b.c.username));
  return scored.slice(0, limit).map(({ c, reason }) => ({
    id: c.id,
    username: c.username,
    displayName: c.displayName,
    avatarUrl: c.avatarUrl,
    reason,
  }));
}
