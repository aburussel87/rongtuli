import type { Paginated } from '../interfaces/paginated.interface';

export const skipTake = (page: number, limit: number) => ({ skip: (page - 1) * limit, take: limit });

export function paginate<T>(data: T[], total: number, page: number, limit: number): Paginated<T> {
  return { data, meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
}
