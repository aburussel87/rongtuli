import type { CommissionPackage } from '@/lib/types';

export interface CommissionInfo {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  commissionsOpen: boolean;
  commissionSlots: number;
  commissionReplyDays: number;
  slotsLeft: number;
  packages: CommissionPackage[];
  depositPercent: number;
  changeRoundsIncluded: number;
}
