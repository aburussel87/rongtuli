'use client';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FollowButton, LikeButton, ReportButton, SaveButton, useAdultGate } from '@/components/actions';
import { ArtCard } from '@/components/art-card';
import { Avatar, Empty, ErrorBox, Modal, PageLoader, Pill } from '@/components/ui';
import { ApiError, del, get, post, qs } from '@/lib/api';
import { useMe, useRequireLogin } from '@/lib/auth';
import { CATEGORY_LABEL, compact, LICENCE_LABEL, money, timeAgo } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { ArtworkDetail, Comment, Paginated } from '@/lib/types';

function Comments({ art }: { art: ArtworkDetail }) {
  const { me } = useMe();
  const requireLogin = useRequireLogin();
  const qc = useQueryClient();
  const [body, setBody] = useState('');
  const list = useInfiniteQuery({
    queryKey: ['comments', art.id],
    queryFn: ({ pageParam }) => get<Paginated<Comment>>(`/artworks/${art.id}/comments${qs({ page: pageParam, limit: 10 })}`),
    initialPageParam: 1,
    getNextPageParam: (l) => (l.meta.page < l.meta.totalPages ? l.meta.page + 1 : undefined),
  });
  const add = useMutation({
    mutationFn: () => post(`/artworks/${art.id}/comments`, { body }),
    onSuccess: () => {
      setBody('');
      void qc.invalidateQueries({ queryKey: ['comments', art.id] });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => del(`/comments/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['comments', art.id] }),
  });
  const comments = list.data?.pages.flatMap((p) => p.data) ?? [];
  const total = list.data?.pages[0]?.meta.total ?? art.commentCount;

  return (
    <section id="comments" className="mt-10 max-w-3xl scroll-mt-24">
      <h2 className="h2 mb-4">Comments ({total})</h2>
      <ul className="space-y-4">
        {comments.map((c) => (
          <li key={c.id} className="flex gap-3">
            <Link href={`/@${c.author.username}`}>
              <Avatar name={c.author.displayName} username={c.author.username} url={c.author.avatarUrl} size={36} />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                <Link href={`/@${c.author.username}`} className="font-bold hover:underline">
                  {c.author.username}
                </Link>{' '}
                <span className="whitespace-pre-line break-words text-ink-2">{c.body}</span>
              </p>
              <div className="mt-1 flex items-center gap-3 text-xs text-muted">
                <span>{timeAgo(c.createdAt)}</span>
                {me && (me.id === c.author.id || art.isOwner) ? (
                  <button className="font-semibold hover:text-bad" onClick={() => remove.mutate(c.id)}>
                    Delete
                  </button>
                ) : (
                  <ReportButton targetType="COMMENT" targetId={c.id} />
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {list.hasNextPage && (
        <button className="link mt-3 text-sm" onClick={() => list.fetchNextPage()}>
          Show older comments
        </button>
      )}
      {art.allowComments ? (
        <form
          className="mt-5 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            requireLogin(() => body.trim() && add.mutate());
          }}
        >
          <input className="field min-w-0 flex-1" placeholder="Add a comment" maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} aria-label="Add a comment" />
          <button className="btn btn-dark" disabled={add.isPending || !body.trim()}>
            Post
          </button>
        </form>
      ) : (
        <p className="mt-4 text-sm text-muted">The artist has turned off comments on this work.</p>
      )}
      <ErrorBox error={add.error} />
    </section>
  );
}

function OwnerTools({ art }: { art: ArtworkDetail }) {
  const qc = useQueryClient();
  const router = useRouter();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const toggle = useMutation({
    mutationFn: () => post(`/artworks/${art.id}/${art.status === 'PUBLISHED' ? 'unpublish' : 'publish'}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['artwork', art.slug] }),
    onError: (e) => toast((e as Error).message, { tone: 'bad' }),
  });
  const remove = useMutation({
    mutationFn: () => del(`/artworks/${art.id}`),
    onSuccess: () => {
      toast('Artwork deleted', { tone: 'good' });
      router.push('/studio/artworks');
    },
  });
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl bg-primary-soft/60 p-3">
      <span className="mr-auto text-sm font-semibold text-ink-2">
        This is your work{art.status !== 'PUBLISHED' && ` · ${art.status === 'DRAFT' ? 'Draft (only you can see it)' : 'Removed by moderators'}`}
      </span>
      <Link href={`/upload?edit=${art.id}`} className="btn btn-soft btn-sm">
        Edit
      </Link>
      {art.status !== 'REMOVED' && (
        <button className="btn btn-soft btn-sm" onClick={() => toggle.mutate()} disabled={toggle.isPending}>
          {art.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
        </button>
      )}
      <button className="btn btn-ghost btn-sm text-bad" onClick={() => setConfirm(true)}>
        Delete
      </button>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Delete this artwork?">
        <p className="text-sm text-ink-2">It disappears from your profile and Explore. Past orders keep their records.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => setConfirm(false)}>
            Keep it
          </button>
          <button className="btn btn-danger" onClick={() => remove.mutate()} disabled={remove.isPending}>
            Delete
          </button>
        </div>
      </Modal>
    </div>
  );
}

export default function ArtworkPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const requireLogin = useRequireLogin();
  const { gate, dialog } = useAdultGate();
  const { data: art, error, isLoading } = useQuery({
    queryKey: ['artwork', slug],
    queryFn: () => get<ArtworkDetail>(`/artworks/${slug}`),
  });
  const [imageIdx, setImageIdx] = useState(0);
  const [listingId, setListingId] = useState<string | null>(null);
  const [followers, setFollowers] = useState<number | null>(null);

  useEffect(() => {
    if (art && !listingId) setListingId(art.listings.find((l) => l.available)?.id ?? null);
    if (art) document.title = `${art.title} by ${art.artist.displayName} · Rongtuli`;
  }, [art, listingId]);

  const addToCart = useMutation({
    mutationFn: (id: string) => post('/cart', { listingId: id, quantity: 1 }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['counts'] });
      void qc.invalidateQueries({ queryKey: ['cart'] });
      toast('Added to your cart', { link: '/cart', tone: 'good' });
    },
    onError: (e) => toast((e as Error).message, { tone: 'bad' }),
  });

  if (isLoading) return <PageLoader />;
  if (error || !art) {
    const mature = error instanceof ApiError && error.status === 403;
    return (
      <Empty
        title={mature ? 'This work is marked mature' : 'Artwork not found'}
        body={mature ? 'Log in to view work marked as mature.' : 'It may have been removed or unpublished.'}
        action={mature ? <Link className="btn btn-primary" href={`/login?next=/art/${slug}`}>Log in</Link> : <Link className="btn btn-primary" href="/explore">Explore art</Link>}
      />
    );
  }

  const selected = art.listings.find((l) => l.id === listingId) ?? null;
  const image = art.images[imageIdx] ?? art.images[0];

  return (
    <div>
      {art.isOwner && <OwnerTools art={art} />}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <div className="overflow-hidden rounded-[1.75rem] bg-surface-2 shadow-[var(--shadow-soft)]">
            {image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image.url} alt={art.title} className="max-h-[78vh] w-full object-contain" />
            )}
          </div>
          {art.images.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-3">
              {art.images.map((img, i) => (
                <button
                  key={img.id}
                  onClick={() => setImageIdx(i)}
                  aria-label={`Image ${i + 1}`}
                  className={`h-16 w-16 overflow-hidden rounded-2xl shadow-[var(--shadow-soft)] sm:h-20 sm:w-20 ${i === imageIdx ? 'ring-2 ring-primary ring-offset-2 ring-offset-page' : ''}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0">
          <p className="text-xs text-muted">
            <Link href="/explore" className="link">
              Explore
            </Link>{' '}
            /{' '}
            <Link href={`/explore?category=${art.category}`} className="hover:text-ink">
              {CATEGORY_LABEL[art.category]}
            </Link>{' '}
            / {art.title}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{art.title}</h1>
          {art.isMature && <Pill tone="warn">Mature</Pill>}

          <div className="mt-4 flex items-center gap-3">
            <Link href={`/@${art.artist.username}`} className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={art.artist.displayName} username={art.artist.username} url={art.artist.avatarUrl} size={44} />
              <span className="min-w-0">
                <span className="block truncate font-bold">{art.artist.displayName}</span>
                <span className="block truncate text-xs text-muted">
                  {art.artist.location && `${art.artist.location} · `}
                  {compact(followers ?? art.artist.followerCount)} followers
                </span>
              </span>
            </Link>
            <FollowButton username={art.artist.username} following={art.artist.isFollowing} onChange={(_f, n) => setFollowers(n)} />
          </div>

          {art.listings.length > 0 ? (
            <>
              <h2 className="mb-2 mt-6 text-sm font-bold">Choose a format</h2>
              <div className="space-y-3" role="radiogroup" aria-label="Format">
                {art.listings.map((l) => (
                  <button
                    key={l.id}
                    role="radio"
                    aria-checked={l.id === listingId}
                    disabled={!l.available}
                    onClick={() => setListingId(l.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left shadow-[var(--shadow-soft)] transition disabled:opacity-50 ${
                      l.id === listingId ? 'bg-primary-soft ring-2 ring-primary' : 'bg-surface hover:bg-white'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-bold">{l.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {l.available ? (l.details ?? '') : 'Sold out'}
                        {l.available && l.remaining !== null && l.type === 'PRINT' && ` · ${l.remaining} left`}
                      </span>
                    </span>
                    <span className="shrink-0 font-bold">{money(l.priceCents)}</span>
                  </button>
                ))}
              </div>
              {selected && (
                <>
                  <p className="mt-5">
                    <span className="text-3xl font-extrabold">{money(selected.priceCents)}</span>{' '}
                    <span className="text-sm text-muted">
                      {selected.type === 'DIGITAL' ? 'instant download after payment' : selected.shippingCents ? `+ ${money(selected.shippingCents)} shipping` : 'plus shipping at checkout'}
                    </span>
                  </p>
                  {!art.isOwner && (
                    <div className="mt-3 flex gap-2">
                      <button
                        className="btn btn-primary min-w-0 flex-1"
                        onClick={() => requireLogin(() => gate(() => router.push(`/checkout?listing=${selected.id}`)))}
                      >
                        Buy now
                      </button>
                      <button
                        className="btn btn-soft min-w-0 flex-1"
                        disabled={addToCart.isPending}
                        onClick={() => requireLogin(() => addToCart.mutate(selected.id))}
                      >
                        Add to cart
                      </button>
                      <span className="flex items-center rounded-full bg-surface px-1.5 shadow-[var(--shadow-soft)]">
                        <SaveButton id={art.id} saved={art.saved} />
                      </span>
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            <div className="mt-6 flex items-center gap-3 rounded-2xl bg-surface p-4 text-sm text-ink-2 shadow-[var(--shadow-soft)]">
              <span className="flex-1">This piece isn't for sale.</span>
              <SaveButton id={art.id} saved={art.saved} />
            </div>
          )}

          <div className="mt-4 flex items-center gap-2 text-sm text-muted">
            <LikeButton id={art.id} liked={art.liked} count={art.likeCount} />
            <span>{art.likeCount.toLocaleString()} likes</span>
            <span className="ml-auto">
              <ReportButton targetType="ARTWORK" targetId={art.id} />
            </span>
          </div>

          <dl className="mt-4 grid grid-cols-[110px_minmax(0,1fr)] gap-x-4 gap-y-2 border-y border-line py-4 text-sm">
            <dt className="text-muted">Medium</dt>
            <dd>{art.medium}</dd>
            {art.size && (
              <>
                <dt className="text-muted">Size</dt>
                <dd>{art.size}</dd>
              </>
            )}
            {art.year && (
              <>
                <dt className="text-muted">Year</dt>
                <dd>{art.year}</dd>
              </>
            )}
            <dt className="text-muted">Made</dt>
            <dd>{art.madeHow === 'BY_HAND' ? 'By hand' : 'Digitally, by the artist'} · no AI</dd>
            {art.shipsFrom && (
              <>
                <dt className="text-muted">Ships from</dt>
                <dd>
                  {art.shipsFrom}
                  {art.shippingDays && ` · ${art.shippingDays}`}
                </dd>
              </>
            )}
            <dt className="text-muted">Licence</dt>
            <dd>
              {LICENCE_LABEL[art.licence]}{' '}
              <Link href="/legal/licensing" className="link text-xs">
                What buyers get
              </Link>
            </dd>
            {selected?.returnDays && (
              <>
                <dt className="text-muted">Returns</dt>
                <dd>Change-of-mind returns within {selected.returnDays} days</dd>
              </>
            )}
          </dl>

          {art.description && <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink-2">{art.description}</p>}
          {art.tags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {art.tags.map((t) => (
                <Link key={t} href={`/explore?q=${encodeURIComponent(t)}`} className="pill bg-surface-2 text-ink-2 hover:bg-primary-soft">
                  #{t}
                </Link>
              ))}
            </div>
          )}

          {art.artist.commissionsOpen && !art.isOwner && (
            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-good-soft p-4">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-good">Want something made just for you?</p>
                <p className="text-xs text-good/90">
                  {art.artist.displayName.split(' ')[0]}'s commissions are open
                  {art.artist.commissionFromCents !== null && ` · from ${money(art.artist.commissionFromCents)}`}
                </p>
              </div>
              <Link href={`/commission/${art.artist.username}`} className="btn btn-good btn-sm">
                Commission {art.artist.displayName.split(' ')[0]}
              </Link>
            </div>
          )}
        </div>
      </div>

      {art.moreFromArtist.length > 0 && (
        <section className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="h2">More from {art.artist.displayName.split(' ')[0]}</h2>
            <Link href={`/@${art.artist.username}`} className="link text-sm">
              View profile
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {art.moreFromArtist.map((a) => (
              <ArtCard key={a.id} art={{ ...a, image: a.image && { ...a.image, width: 1, height: 1 } }} showArtist={false} />
            ))}
          </div>
        </section>
      )}

      <Comments art={art} />
      {dialog}
    </div>
  );
}
