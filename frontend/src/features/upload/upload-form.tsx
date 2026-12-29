'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Skeleton } from '@/components/skeleton';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { Upload } from '@/components/icons';
import { Busy } from '@/components/ui';
import { PlanCard } from '@/features/plan/plan-card';
import { StepTrail } from '@/components/painted/step-trail';
import { DetailFields } from './detail-fields';
import { DisplayOptions } from './display-options';
import { CHECK_WORDS } from './steps/check-words';
import { HowMade, OriginBar } from './steps/how-made';
import { ImagePanel } from './image-panel';
import { ArtworkKeyDialog } from './ownership/artwork-key-dialog';
import { OwnershipIntro } from './ownership/ownership-intro';
import { LockedOriginal } from './ownership/locked-original';
import { PublishOptions } from './publish-options';
import { SaleOptions } from './sale-options';
import { useUploadForm } from './use-upload-form';

export function UploadForm() {
  const upload = useUploadForm();
  const { editId, loading, plan, existing, form, set, busy, save, dialog, asking, setAsking, answer, answered, sent, checked, check } = upload;

  if (loading || plan.isLoading || (editId && existing.isLoading)) return editId ? <Skeleton of={['header', 'upload']} /> : <PageSkeleton />;
  if (editId && existing.data && !existing.data.isOwner) return <p>You can only edit your own work.</p>;

  const free = !editId && plan.data?.status === 'BASIC' ? plan.data : null;
  // Paying updates the plan, and the form takes this card's place.
  if (free && free.artworks >= free.freeArtworks)
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Upload art" note={`The free plan has room for ${free.freeArtworks} artworks, and you have ${free.artworks}. Pay for a month to upload more.`} icon={<Upload size={22} />} />
        <PlanCard />
      </div>
    );

  return (
    <div>
      <PageHeader title={editId ? 'Edit artwork' : 'Upload art'} note="Post it to your followers, and choose whether it's also for sale." icon={<Upload size={22} />} />

      {free && (
        <p className="mb-5 rounded-2xl bg-primary-soft px-4 py-3 text-sm text-ink-2">
          Free plan: {free.artworks} of {free.freeArtworks} artworks used.{' '}
          <Link href="/pricing" className="link">
            Get unlimited uploads
          </Link>
        </p>
      )}
      {asking ? (
        <HowMade onDone={answer} onCancel={answered ? () => setAsking(false) : undefined} />
      ) : (
        <>
          {existing.data?.reviewNote && (
            <p className="mb-5 rounded-2xl bg-bad-soft px-4 py-3 text-sm text-bad">
              <b>Not approved:</b> {existing.data.reviewNote}
            </p>
          )}
          {!editId && (
            <div className="mb-7">
              <StepTrail at={2} />
            </div>
          )}
          <OriginBar origin={form} checked={checked} check={check} onChange={() => setAsking(true)} />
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
              {upload.locked && <LockedOriginal upload={upload} />}
              <SaleOptions upload={upload} />
              <DisplayOptions upload={upload} />
              <PublishOptions form={form} set={set} />

              <div className="flex gap-3 pt-2">
                <button className="btn btn-primary h-12 min-w-0 flex-1 text-base" disabled={!!busy}>
                  <Busy on={!!busy}>
                    {busy ?? (sent ? 'Save changes' : CHECK_WORDS[check].button)}
                  </Busy>
                </button>
                {!sent && (
                  <button type="button" className="btn btn-soft h-12" disabled={!!busy} onClick={() => void save(false)}>
                    Save draft
                  </button>
                )}
              </div>
            </form>
          </div>
        </>
      )}
      {dialog}
      {upload.keyGate.dialog}
      <OwnershipIntro upload={upload} />
      <ArtworkKeyDialog upload={upload} />
    </div>
  );
}
