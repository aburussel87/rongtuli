'use client';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { Upload } from '@/components/icons';
import { Busy, PageLoader } from '@/components/ui';
import { PlanCard } from '@/features/plan/plan-card';
import { DetailFields } from './detail-fields';
import { DisplayOptions } from './display-options';
import { ImagePanel } from './image-panel';
import { PublishOptions } from './publish-options';
import { SaleOptions } from './sale-options';
import { useUploadForm } from './use-upload-form';

export function UploadForm() {
  const upload = useUploadForm();
  const { editId, loading, plan, existing, form, set, busy, save, dialog } = upload;

  if (loading || plan.isLoading || (editId && existing.isLoading)) return <PageLoader />;
  if (editId && existing.data && !existing.data.isOwner) return <p>You can only edit your own work.</p>;

  const free = !editId && plan.data?.status === 'BASIC' ? plan.data : null;
  // Paying updates the plan, and the form takes this card's place.
  if (free && free.artworks >= free.freeArtworks)
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Upload art" note={`The free plan has room for ${free.freeArtworks} artworks, and you have ${free.artworks}. Pay for a month to upload more.`} icon={Upload} />
        <PlanCard />
      </div>
    );

  return (
    <div>
      <PageHeader title={editId ? 'Edit artwork' : 'Upload art'} note="Post it to your followers, and choose whether it's also for sale." icon={Upload} />

      {free && (
        <p className="mb-5 rounded-2xl bg-primary-soft px-4 py-3 text-sm text-ink-2">
          Free plan: {free.artworks} of {free.freeArtworks} artworks used.{' '}
          <Link href="/pricing" className="link">
            Get unlimited uploads
          </Link>
        </p>
      )}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <ImagePanel upload={upload} />

        <form
          className="min-w-0 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save(true);
          }}
        >
          <DetailFields form={form} set={set} />
          <SaleOptions upload={upload} />
          <DisplayOptions upload={upload} />
          <PublishOptions form={form} set={set} />

          <div className="flex gap-3 pt-2">
            <button className="btn btn-primary h-12 min-w-0 flex-1 text-base" disabled={!!busy}>
              <Busy on={!!busy}>
                {busy ?? (existing.data?.status === 'PUBLISHED' ? 'Save changes' : 'Publish')}
              </Busy>
            </button>
            {existing.data?.status !== 'PUBLISHED' && (
              <button type="button" className="btn btn-soft h-12" disabled={!!busy} onClick={() => void save(false)}>
                Save draft
              </button>
            )}
          </div>
        </form>
      </div>
      {dialog}
    </div>
  );
}
