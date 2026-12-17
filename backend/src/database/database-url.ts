/**
 * Supabase's transaction pooler (port 6543, PgBouncer) doesn't support prepared statements.
 * Prisma needs `pgbouncer=true` there, so it is added automatically if the URL lacks it.
 */
export function runtimeDatabaseUrl(raw: string | undefined): string | undefined {
  if (!raw) return raw;
  try {
    const url = new URL(raw);
    if (url.port === '6543' && !url.searchParams.has('pgbouncer')) url.searchParams.set('pgbouncer', 'true');
    if (url.port === '6543' && !url.searchParams.has('connection_limit')) url.searchParams.set('connection_limit', '5');
    return url.toString();
  } catch {
    return raw;
  }
}
