import type { NextFunction, Request, Response } from 'express';

/**
 * Anonymous reads may be cached (and revalidated); anything personal or any write must never be
 * stored by a CDN or shared cache.
 */
export function cacheControl(cookieName: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const isRead = req.method === 'GET' || req.method === 'HEAD';
    const hasCredentials = Boolean(req.headers.authorization) || Boolean(req.cookies?.[cookieName]);
    if (isRead && !hasCredentials) {
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    } else {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Vary', 'Cookie, Authorization');
    }
    next();
  };
}
