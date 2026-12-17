import { SetMetadata } from '@nestjs/common';

export const AUDIT_KEY = 'audit';

export interface AuditMeta {
  entityType: string;
  /** Overrides the action derived from the HTTP method (POST→CREATE, PATCH/PUT→UPDATE, DELETE→DELETE). */
  action?: string;
}

/** Records a successful write in the activity log and tells staff panels to refresh. */
export const Audit = (entityType: string, action?: string) =>
  SetMetadata(AUDIT_KEY, { entityType, action } satisfies AuditMeta);
