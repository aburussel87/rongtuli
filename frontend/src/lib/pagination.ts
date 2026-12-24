import type { Paginated } from './types';

/** `getNextPageParam` for every "load more" list: the next page number, or undefined at the end. */
export const nextPage = (last: Paginated<unknown>) => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined);
