import { ConsoleLogger, type LogLevel } from '@nestjs/common';
import { currentRequestId } from './request-context';

/**
 * Nest's console logger, plus the current request ID on every line. In production it writes one
 * JSON object per line (Render's log search can filter on `requestId`, `level`, `context`).
 */
export class AppLogger extends ConsoleLogger {
  protected override getJsonLogObject(
    message: unknown,
    options: { context: string; logLevel: LogLevel; writeStreamType?: 'stdout' | 'stderr'; errorStack?: unknown },
  ) {
    const base = super.getJsonLogObject(message, options);
    const requestId = currentRequestId();
    return requestId ? Object.assign(base, { requestId }) : base;
  }

  protected override formatContext(context: string): string {
    const requestId = currentRequestId();
    return super.formatContext(requestId ? `${context} ${requestId.slice(0, 8)}` : context);
  }
}
