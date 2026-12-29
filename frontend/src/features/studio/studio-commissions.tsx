'use client';
import { Skeleton } from '@/components/skeleton';
import { Suspense } from 'react';
import { CommissionList } from '@/features/commissions/commission-list';
import { CommissionSettings } from './commission-settings';
import { PackageManager } from './package-manager';

export function StudioCommissions() {
  return (
    <div>
      <h2 className="h2 mb-4">Commissions</h2>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <Suspense fallback={<Skeleton of="rows" />}>
            <CommissionList role="artist" />
          </Suspense>
        </div>
        <div className="min-w-0 space-y-6">
          <CommissionSettings />
          <PackageManager />
        </div>
      </div>
    </div>
  );
}
