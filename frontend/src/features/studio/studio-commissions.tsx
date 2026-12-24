'use client';
import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import { CommissionList } from '@/features/commissions/commission-list';
import { CommissionSettings } from './commission-settings';
import { PackageManager } from './package-manager';

export function StudioCommissions() {
  return (
    <div>
      <h1 className="h1 mb-5">Commissions</h1>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <Suspense fallback={<PageLoader />}>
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
