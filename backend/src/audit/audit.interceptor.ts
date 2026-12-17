import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { from, Observable, switchMap, tap } from 'rxjs';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { clientIp } from '../common/utils/client-ip';
import { RealtimeService } from '../realtime/realtime.service';
import { AUDIT_KEY, AuditMeta } from './audit.decorator';
import { AuditService, ENTITY_TOPICS } from './audit.service';

const METHOD_ACTIONS: Record<string, string> = { POST: 'CREATE', PUT: 'UPDATE', PATCH: 'UPDATE', DELETE: 'DELETE' };

function labelFrom(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined;
  const b = body as Record<string, unknown>;
  for (const key of ['title', 'name', 'displayName', 'username', 'code', 'targetLabel']) {
    if (typeof b[key] === 'string' && b[key]) return b[key] as string;
  }
  return undefined;
}

/**
 * Global interceptor: after a successful @Audit write, logs it and pushes a `changed` event to
 * staff panels. Keeping both here means controllers never emit events themselves.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const meta = this.reflector.get<AuditMeta | undefined>(AUDIT_KEY, context.getHandler());
    if (!meta || context.getType() !== 'http') return next.handle();

    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const action = meta.action ?? METHOD_ACTIONS[req.method] ?? req.method;
    const paramId = typeof req.params?.id === 'string' ? req.params.id : undefined;

    // Deleted rows can't be looked up afterwards, so fetch their label first.
    const before = action === 'DELETE' && paramId ? this.audit.labelFor(meta.entityType, paramId) : Promise.resolve(undefined);

    return from(before).pipe(
      switchMap((preLabel) =>
        next.handle().pipe(
          tap((body) => {
            const user = req.user;
            const entityId =
              paramId ?? (body && typeof body === 'object' && typeof (body as { id?: unknown }).id === 'string'
                ? (body as { id: string }).id
                : undefined);
            const label = preLabel ?? labelFrom(body) ?? entityId ?? '';
            this.audit.record({
              userId: user?.id,
              username: user?.username ?? 'anonymous',
              action,
              entityType: meta.entityType,
              entityId,
              summary: `${action} ${meta.entityType}${label ? ` "${label}"` : ''}`,
              ip: clientIp(req, Boolean(req.app?.get('trust proxy'))),
            });
            const topic = ENTITY_TOPICS[meta.entityType];
            if (topic) this.realtime.staffChanged(topic);
          }),
        ),
      ),
    );
  }
}
