const PLACE = 'tulio-printed';

const all = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(PLACE) ?? '[]') as string[];
  } catch {
    return [];
  }
};

/** Whether this browser has printed the receipt before. The printer runs only the first time. */
export const wasPrinted = (id: string) => all().includes(id);

export function markPrinted(id: string) {
  try {
    localStorage.setItem(PLACE, JSON.stringify([id, ...all().filter((x) => x !== id)].slice(0, 300)));
  } catch {
    // Without storage it simply prints again.
  }
}
