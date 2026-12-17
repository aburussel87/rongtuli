import type { Request } from 'express';

/**
 * Real client IP. Proxy headers are only trusted when TRUST_PROXY is on, otherwise anyone could
 * spoof them to dodge rate limits. CF-Connecting-IP wins (Cloudflare), then the first
 * X-Forwarded-For hop, then Express's req.ip.
 */
export function clientIp(req: Request, trustProxy: boolean): string {
  if (trustProxy) {
    const cf = req.headers['cf-connecting-ip'];
    if (typeof cf === 'string' && cf) return cf.trim();
    const xff = req.headers['x-forwarded-for'];
    const first = (Array.isArray(xff) ? xff[0] : xff)?.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.ip ?? req.socket.remoteAddress ?? 'unknown';
}
