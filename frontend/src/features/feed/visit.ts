import { useEffect, useRef } from 'react';

/**
 * A visit to the feed. The server keeps one order per visit, so going into an artwork and back shows
 * the same feed; after a while, or a reload, it is ranked again.
 */
export interface Visit {
  load: string;
  /** Artworks this device showed before this visit; the server moves them down. */
  seen?: string;
}

const VISIT_MS = 10 * 60_000;
const SEEN_KEY = 'tulio.feedSeen';
/** Kept in step with SEEN_KEY_LENGTH and FeedQueryDto in the backend. */
const ID_LENGTH = 8;
const MAX_SEEN = 150;

let current: { visit: Visit; at: number } | null = null;

function readSeen(): string[] {
  try {
    return (localStorage.getItem(SEEN_KEY) ?? '').split(',').filter((id) => /^[0-9a-f]{8}$/.test(id));
  } catch {
    return []; // private browsing can refuse storage
  }
}

export function currentVisit(): Visit {
  if (typeof window === 'undefined') return { load: 'server' };
  if (!current || Date.now() - current.at > VISIT_MS) {
    current = { visit: { load: Math.random().toString(36).slice(2, 12), seen: readSeen().join(',') || undefined }, at: Date.now() };
  }
  return current.visit;
}

function markSeen(id: string) {
  const short = id.slice(0, ID_LENGTH);
  const seen = readSeen().filter((s) => s !== short);
  try {
    localStorage.setItem(SEEN_KEY, [...seen, short].slice(-MAX_SEEN).join(','));
  } catch {
    // Not remembered; the feed still works.
  }
}

/** Counts an artwork as seen once at least half a screen or half the post was in view for a second. */
export function useSeen<T extends Element>(id: string) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const watch = new IntersectionObserver(
      ([e]) => {
        clearTimeout(timer);
        if (e.intersectionRatio < 0.5 && e.intersectionRect.height < innerHeight / 2) return;
        timer = setTimeout(() => {
          markSeen(id);
          watch.disconnect();
        }, 1000);
      },
      { threshold: [0, 0.25, 0.5, 0.75] },
    );
    watch.observe(el);
    return () => {
      clearTimeout(timer);
      watch.disconnect();
    };
  }, [id]);
  return ref;
}
