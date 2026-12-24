/** Joining words that say nothing about the work ("painting of a fox" → painting, fox). */
const FILLER = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);
const MAX_WORDS = 8;

/** The words of a search: lowercase, without accents or punctuation. Filler is dropped unless that's all there is. */
export function searchWords(query: string): string[] {
  const words = query
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase()
    // The same characters the database's search_text() turns into spaces.
    .split(/[\s.,;:!?()[\]{}"'“”/\\|_#@+*&-]+/)
    .filter(Boolean);
  const useful = words.filter((w) => !FILLER.has(w));
  return [...new Set(useful.length ? useful : words)].slice(0, MAX_WORDS);
}
