/**
 * Supabase's transaction pooler (port 6543, PgBouncer) doesn't support prepared statements.
 * Prisma needs `pgbouncer=true` there, so it is added automatically if the URL lacks it.
 */
export function runtimeDatabaseUrl(raw: string | undefined, poolSize = 10, poolTimeoutSec = 20): string | undefined {
  if (!raw) return raw;
  try {
    const url = new URL(raw);
    if (url.port === '6543' && !url.searchParams.has('pgbouncer')) url.searchParams.set('pgbouncer', 'true');
    // Connections per API instance. PgBouncer multiplexes them, so this can exceed Postgres' own
    // limit; 10 leaves room for the background job cycle plus bursts of slow requests.
    if (!url.searchParams.has('connection_limit')) url.searchParams.set('connection_limit', String(poolSize));
    // How long a request waits for a free connection before failing (Prisma's default is 10 s).
    if (!url.searchParams.has('pool_timeout')) url.searchParams.set('pool_timeout', String(poolTimeoutSec));
    return url.toString();
  } catch {
    return raw;
  }
}
