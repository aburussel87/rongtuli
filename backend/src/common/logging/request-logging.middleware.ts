import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { requestContext } from './request-context';

/** A caller-supplied ID is kept only if it looks harmless (so it can't inject into log lines). */
const SAFE_ID = /^[A-Za-z0-9._-]{8,64}$/;

/**
 * Gives every request an ID (echoed back as `X-Request-Id`, so a user or the web app can quote it
 * in a bug report) and writes one access-log line when the response finishes: method, path,
 * status, duration. Query strings are left out of the log: they can hold search text or tokens.
 */
export function requestLogging() {
  const logger = new Logger('HTTP');
  return (req: Request, res: Response, next: NextFunction) => {
    const incoming = req.headers['x-request-id'];
    const requestId = typeof incoming === 'string' && SAFE_ID.test(incoming) ? incoming : randomUUID();
    res.setHeader('X-Request-Id', requestId);
    const started = process.hrtime.bigint();

    res.on('finish', () => {
      const path = req.originalUrl.split('?')[0];
      if (path === '/api/health' && res.statusCode < 400) return; // Render pings this constantly.
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      const userId = (req as Request & { user?: { id?: string } }).user?.id;
      const line = `${req.method} ${path} ${res.statusCode} ${ms.toFixed(0)}ms${userId ? ` user=${userId}` : ''}`;
      requestContext.run({ requestId }, () => {
        if (res.statusCode >= 500) logger.error(line);
        else if (ms > 2_000) logger.warn(`${line} (slow)`);
        else logger.log(line);
      });
    });

    requestContext.run({ requestId }, next);
  };
}
