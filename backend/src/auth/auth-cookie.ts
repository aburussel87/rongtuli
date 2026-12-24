import type { CookieOptions, Request, Response } from 'express';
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

/** A signed token and when it stops working; the cookie lasts exactly as long. */
export interface SessionToken {
  token: string;
  expiresAt: Date;
}

/** Without `expiresAt`: the options for clearing the cookie. */
export function authCookieOptions(config: ConfigService<EnvironmentVariables, true>, expiresAt?: Date): CookieOptions {
  const domain = config.get('COOKIE_DOMAIN', { infer: true });
  return {
    httpOnly: true,
    secure: config.get('NODE_ENV', { infer: true }) === 'production',
    sameSite: 'lax',
    path: '/',
    ...(domain ? { domain } : {}),
    ...(expiresAt ? { maxAge: Math.max(0, expiresAt.getTime() - Date.now()) } : {}),
  };
}

type Config = ConfigService<EnvironmentVariables, true>;

/**
 * Members and staff have separate cookies. On localhost the website and the admin panel share one
 * cookie jar (browsers ignore the port), and signing in to one must not touch the other.
 */
export function cookieName(config: Config, staff: boolean): string {
  const name = config.get('AUTH_COOKIE_NAME', { infer: true });
  return staff ? `${name}_staff` : name;
}

const hostOf = (url: string) => (URL.canParse(url) ? new URL(url).host : null);

/** Which app a browser's request came through, from the host its proxy reports. Null when unknown. */
export function appOf(req: Request, config: Config): 'site' | 'panel' | null {
  const host = req.headers['x-forwarded-host'];
  if (!host) return null;
  if (host === hostOf(config.get('ADMIN_PANEL_URL', { infer: true }))) return 'panel';
  if (host === hostOf(config.get('PUBLIC_SITE_URL', { infer: true }))) return 'site';
  return null;
}

export function readAuthCookie(req: Request, config: Config, staff: boolean): string | undefined {
  return (req.cookies as Record<string, string> | undefined)?.[cookieName(config, staff)] || undefined;
}

export function setAuthCookie(res: Response, config: Config, session: SessionToken, staff: boolean): void {
  res.cookie(cookieName(config, staff), session.token, authCookieOptions(config, session.expiresAt));
}
