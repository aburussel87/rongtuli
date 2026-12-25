/* Copied from frontend/src/features/disputes/types.ts by scripts/sync-shared.ts. Edit it there. */
import type { Person } from '@/lib/types';
import type { CaseKind } from './reasons';

export interface EvidenceFile {
  id: string;
  kind: 'IMAGE' | 'FILE';
  name: string;
  size: number;
  url: string;
}

export interface Dispute {
  id: string;
  status: 'OPEN' | 'REFUNDED' | 'PARTIAL_REFUND' | 'RELEASED';
  kind: CaseKind;
  reason: string;
  /** Everything the buyer paid. */
  paidCents: number;
  refundCents: number | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  evidenceDueAt: string | null;
  decisionDueAt: string | null;
  openedBy: Person | null;
  order: { id: string; number: number; buyer: Person | null; seller: Person | null } | null;
  commission: { id: string; number: number; title: string; buyer: Person | null; artist: Person | null } | null;
  evidence: { id: string; body: string; createdAt: string; author: Person | null; files: EvidenceFile[] }[];
  canAddEvidence: boolean;
}
