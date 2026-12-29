'use client';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Eye } from '@/components/icons';
import { Bone } from '@/components/skeleton/shapes';
import { ErrorBox, Modal } from '@/components/ui';
import { ArtworkAbout } from '@/features/artworks/artwork-about';
import { ArtworkGallery } from '@/features/artworks/artwork-gallery';
import { get } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import type { Me, Profile } from '@/lib/types';
import { SIZE, validSize } from '../picture-settings';
import { useVisitorPictures } from '../use-picture-preview';
import type { UploadState } from '../use-upload-form';
import { asVisitorsSee } from './as-visitors-see';

/** Opens the artwork's page as visitors will see it, before anything is saved. */
export function VisitorPreview({ upload }: { upload: UploadState }) {
  const { me } = useMe();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const { displaySize } = upload.form;
  return (
    <>
      <button
        type="button"
        className="btn btn-soft btn-sm shrink-0"
        onClick={() => (validSize(displaySize) ? setOpen(true) : toast(`The picture size must be between ${SIZE.min} and ${SIZE.max} pixels.`, { tone: 'bad' }))}
      >
        <Eye size={16} /> Preview
      </button>
      <Modal open={open && !!me} onClose={() => setOpen(false)} title="How visitors see it" wide="page">
        {me && <Page upload={upload} me={me} />}
      </Modal>
    </>
  );
}

function Page({ upload, me }: { upload: UploadState; me: Me }) {
  const { form, locked, existing } = upload;
  const profile = useQuery({ queryKey: ['profile', me.username], queryFn: () => get<Profile>(`/artists/${me.username}`) });
  const { made, error } = useVisitorPictures(upload, locked || form.digital.on);
  const { art, missing } = asVisitorsSee(form, { me, profile: profile.data, stored: existing.data, locked });
  const images = made.flatMap((p, i) => (p ? [{ id: String(i), ...p }] : []));
  return (
    <div>
      <p className="-mt-2 mb-4 text-sm text-muted">Nothing is saved yet. Buttons don’t work here.</p>
      {(missing.length > 0 || error) && (
        <div className="mb-4 space-y-2">
          {missing.length > 0 && <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">Not for sale yet: {missing.join('. ')}.</p>}
          <ErrorBox error={error} />
        </div>
      )}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {images.length ? (
          // The pictures can be looked through, but there is nothing to download yet.
          <div onClickCapture={(e) => (e.target as Element).closest('a') && e.preventDefault()}>
            <ArtworkGallery art={{ ...art, images }} />
          </div>
        ) : made.length && !error ? (
          <div className="skeleton h-fit" role="status" aria-label="Making the pictures">
            <Bone className="aspect-[4/5] max-h-[60dvh] w-full rounded-[1.75rem]" />
          </div>
        ) : (
          <div className="grid aspect-[4/5] max-h-[60dvh] w-full place-items-center rounded-[1.75rem] bg-surface-2 p-6 text-center text-sm text-muted">{made.length ? 'The pictures couldn’t be made' : 'Your main picture goes here'}</div>
        )}
        <div inert className="min-w-0">
          <ArtworkAbout art={art} selected={art.listings.find((l) => l.available) ?? null} onSelect={() => undefined} preview />
        </div>
      </div>
    </div>
  );
}
