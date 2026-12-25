'use client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { get, qs } from '@/lib/api';

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

/** Paged list with filters held in state; search is debounced. */
export function useList<T>(key: string, path: string, filters: Record<string, string | undefined>) {
  const [page, setPage] = useState(1);
  const sig = JSON.stringify(filters);
  useEffect(() => setPage(1), [sig]);
  const q = useQuery({
    queryKey: [key, path, sig, page],
    queryFn: () => get<Paginated<T>>(`${path}${qs({ ...filters, page, limit: 25 })}`),
    placeholderData: keepPreviousData,
  });
  return { ...q, page, setPage };
}

export function useDebounced(value: string, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value.trim()), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export type List<T> = ReturnType<typeof useList<T>>;
