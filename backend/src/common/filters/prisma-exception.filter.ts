import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

/**
 * Turns known Prisma errors into clean HTTP responses and hides everything else behind a
 * generic 500, so stack traces and SQL never reach clients.
 */
@Catch()
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    if (res.headersSent) return;

    if (exception instanceof HttpException) {
      res.status(exception.getStatus()).json(exception.getResponse());
      return;
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002': {
          const target = exception.meta?.target;
          const fields = Array.isArray(target) ? target.join(', ') : String(target ?? 'value');
          this.send(res, HttpStatus.CONFLICT, `A record with the same ${fields} already exists`, 'Conflict');
          return;
        }
        case 'P2003':
          this.send(res, HttpStatus.CONFLICT, 'This record is still referenced by other records', 'Conflict');
          return;
        case 'P2025':
          this.send(res, HttpStatus.NOT_FOUND, 'Record not found', 'Not Found');
          return;
      }
    }

    // express/multer raise these for oversized bodies or uploads.
    const status = (exception as { status?: number })?.status;
    if (status === 413) {
      this.send(res, 413, 'The request or file is too large', 'Payload Too Large');
      return;
    }

    this.logger.error(
      exception instanceof Error ? exception.message : String(exception),
      exception instanceof Error ? exception.stack : undefined,
    );
    this.send(res, HttpStatus.INTERNAL_SERVER_ERROR, 'Something went wrong. Please try again.', 'Internal Server Error');
  }

  private send(res: Response, statusCode: number, message: string, error: string) {
    res.status(statusCode).json({ statusCode, message, error });
  }
}
