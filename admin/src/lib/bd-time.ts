/* Copied from frontend/src/lib/bd-time.ts by scripts/sync-shared.ts. Edit it there. */
/** Dates with a time, always in Bangladesh time (UTC+6, no summer time), so server and browser agree. */
const OFFSET_MS = 6 * 3_600_000;

/** "5 Jan 2027, 6:00 pm" */
export const bdTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });

/** For <input type="datetime-local">, and back. */
export const toBdInput = (iso: string) => new Date(Date.parse(iso) + OFFSET_MS).toISOString().slice(0, 16);
export const fromBdInput = (text: string) => new Date(`${text}:00+06:00`).toISOString();
