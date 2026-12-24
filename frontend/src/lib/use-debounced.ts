'use client';
import { useEffect, useState } from 'react';

/** Waits for typing to pause before searching, so each keystroke isn't a request. */
export function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
