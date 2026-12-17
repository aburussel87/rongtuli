import type { CookieOptions } from 'express';
import type { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../config/env.validation';

/** Parses "7d" / "12h" / "30m" / seconds into milliseconds for the cookie lifetime. */
export function durationMs(value: string): number {
  const match = /^(\d+)\s*([smhd]?)$/.exec(value.trim());
  if (!match) return 7 * 86_400_000;
  const n = Number(match[1]);
  const unit = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000, '': 1_000 }[match[2] as 's' | 'm' | 'h' | 'd' | ''];
  return n * unit;
}

export function authCookieOptions(config: ConfigService<EnvironmentVariables, true>, withMaxAge = true): CookieOptions {
  const domain = config.get('COOKIE_DOMAIN', { infer: true });
  return {
    httpOnly: true,
    secure: config.get('NODE_ENV', { infer: true }) === 'production',
    sameSite: 'lax',
    path: '/',
    ...(domain ? { domain } : {}),
    ...(withMaxAge ? { maxAge: durationMs(config.get('JWT_EXPIRES_IN', { infer: true })) } : {}),
  };
}
