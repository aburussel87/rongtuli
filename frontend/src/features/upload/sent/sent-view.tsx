'use client';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Picture } from '@/components/picture';
import { ErrorBox } from '@/components/ui';
import { get } from '@/lib/api';
import type { ArtworkDetail } from '@/lib/types';
import { StepTrail } from '@/components/painted/step-trail';
import '@/components/painted/steps.css';
import './sent.css';

interface Stage {
  at: 0 | 1 | 2;
  /** How the frame around the picture moves. */
  look: 'public' | 'ai' | 'team' | 'declined';
  title: string;
  text: ReactNode;
}

function stageOf(art: ArtworkDetail): Stage {
  if (art.status === 'PUBLISHED') return { at: 2, look: 'public', title: 'It’s on the wall', text: <>“{art.title}” is public. Your followers can see it now.</> };
  if (art.status === 'PENDING' && art.waitingFor === 'AI')
    return { at: 1, look: 'ai', title: 'Taking a close look', text: 'An AI check is looking at your pictures. You can wait here or leave: we’ll tell you as soon as it’s done.' };
  if (art.status === 'PENDING') return { at: 1, look: 'team', title: 'In good hands', text: 'Someone from our team looks at it before it goes public. We’ll tell you as soon as it is.' };
  return { at: 0, look: 'declined', title: art.reviewNote ? 'Not approved' : 'Saved as a draft', text: art.reviewNote ?? 'Only you can see it. Publish it whenever you like.' };
}

/** After an upload: public at once, with the AI, or with our team. It changes by itself when there is news. */
export function SentView({ slug }: { slug: string }) {
  const q = useQuery({
    queryKey: ['artwork', slug],
    queryFn: () => get<ArtworkDetail>(`/artworks/${slug}`),
    staleTime: 0,
    // News comes over the live connection; this is for when there is none.
    refetchInterval: (query) => (query.state.data?.status === 'PENDING' ? (query.state.data.waitingFor === 'AI' ? 4000 : 30_000) : false),
  });
  if (q.isLoading) return <PageSkeleton />;
  if (!q.data) return <ErrorBox error={q.error} />;
  const art = q.data;
  if (!art.isOwner) return <p>You can only see this for your own work.</p>;
  const stage = stageOf(art);
  const cover = art.images[0];
  return (
    <div className="mx-auto max-w-xl pb-8 pt-2 text-center">
      <StepTrail at={stage.at} steps={['Sent', 'Check', 'Public']} />
      <div className="sent-frame mx-auto mt-8" data-look={stage.look}>
        <span className="sent-nail" aria-hidden />
        <div className="sent-canvas">
          {cover && <Picture src={cover.url} alt={art.title} width={cover.width} height={cover.height} className="block max-h-[42vh] w-full object-contain" />}
          <span className="sent-light" aria-hidden />
        </div>
      </div>
      <div key={stage.look} className="step-in mt-7" aria-live="polite">
        <h1 className="font-display text-[1.75rem] font-bold leading-tight tracking-tight sm:text-[2.4rem]">{stage.title}</h1>
        <p className="mt-2 break-words text-sm text-ink-2 sm:text-base">{stage.text}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {stage.look === 'declined' ? (
            <Link href={`/upload?edit=${art.id}`} className="btn btn-primary">
              Edit it
            </Link>
          ) : (
            <Link href={`/art/${art.slug}`} className="btn btn-primary">
              See the artwork
            </Link>
          )}
          <Link href="/studio/artworks" className="btn btn-soft">
            My artworks
          </Link>
          <Link href="/upload" className="btn btn-ghost">
            Upload another
          </Link>
        </div>
      </div>
    </div>
  );
}
