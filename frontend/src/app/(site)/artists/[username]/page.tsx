'use client';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FollowButton, ReportButton } from '@/components/actions';
import { Masonry } from '@/components/art-card';
import { Avatar, Empty, PageLoader, Pill, Stars, Tabs } from '@/components/ui';
import { get, post, qs } from '@/lib/api';
import { useRequireLogin } from '@/lib/auth';
import { compact, date, money } from '@/lib/format';
import type { ArtworkCard, Paginated, Profile, Review } from '@/lib/types';

type Tab = 'works' | 'for-sale' | 'commissions' | 'reviews' | 'about';

function CommissionsCard({ p }: { p: Profile }) {
  const c = p.commissions;
  return (
    <section className="card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">Commissions</h2>
        {c.open ? <Pill tone="good">Open · {c.slotsLeft} slot{c.slotsLeft === 1 ? '' : 's'}</Pill> : <Pill>Closed</Pill>}
      </div>
      {c.packages.length > 0 ? (
        <ul className="mt-3 divide-y divide-line">
          {c.packages.map((pkg) => (
            <li key={pkg.id} className="flex items-start justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="block text-sm font-bold">{pkg.name}</span>
                <span className="block text-xs text-muted">About {Math.max(1, Math.round(pkg.turnaroundDays / 7))} week{pkg.turnaroundDays >= 11 ? 's' : ''}</span>
              </span>
              <span className="shrink-0 text-sm font-bold">from {money(pkg.priceCents)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted">No packages yet.</p>
      )}
      {c.open && !p.isMe && (
        <Link href={`/commission/${p.username}`} className={`btn btn-primary mt-2 w-full ${c.slotsLeft === 0 ? 'pointer-events-none opacity-50' : ''}`}>
          {c.slotsLeft === 0 ? 'Slots are full' : 'Request a commission'}
        </Link>
      )}
      {p.isMe && (
        <Link href="/studio/commissions" className="btn btn-soft mt-2 w-full">
          Edit packages
        </Link>
      )}
      <p className="mt-3 text-xs text-muted">Pay 50% to start and 50% when it's finished. Two rounds of changes included.</p>
    </section>
  );
}

function ReviewList({ username, limit, compactView = false }: { username: string; limit: number; compactView?: boolean }) {
  const { data } = useQuery({
    queryKey: ['reviews', username, limit],
    queryFn: () => get<Paginated<Review>>(`/artists/${username}/reviews${qs({ limit })}`),
  });
  if (!data) return null;
  if (data.data.length === 0) return compactView ? null : <Empty title="No reviews yet" body="Reviews appear after orders and commissions are completed." />;
  return (
    <ul className={compactView ? 'divide-y divide-line' : 'space-y-3'}>
      {data.data.map((r) => (
        <li key={r.id} className={compactView ? 'py-3' : 'card p-4'}>
          <p className="text-sm font-bold">
            {r.author ? `${r.author.displayName.split(' ')[0]} ${r.author.displayName.split(' ')[1]?.[0] ?? ''}.` : 'Former member'} · {r.kind}
          </p>
          {!compactView && <Stars rating={r.rating} />}
          <p className="mt-0.5 text-sm text-ink-2">{r.body}</p>
        </li>
      ))}
    </ul>
  );
}

export default function ArtistPage() {
  const { username } = useParams<{ username: string }>();
  const router = useRouter();
  const requireLogin = useRequireLogin();
  const [tab, setTab] = useState<Tab>('works');
  const [followers, setFollowers] = useState<number | null>(null);
  const profile = useQuery({ queryKey: ['profile', username], queryFn: () => get<Profile>(`/artists/${username}`) });
  const works = useInfiniteQuery({
    queryKey: ['profile-works', username, tab === 'for-sale' ? 'for-sale' : 'works'],
    queryFn: ({ pageParam }) =>
      get<Paginated<ArtworkCard>>(`/artists/${username}/artworks${qs({ tab: tab === 'for-sale' ? 'for-sale' : 'works', page: pageParam, limit: 18 })}`),
    initialPageParam: 1,
    getNextPageParam: (l) => (l.meta.page < l.meta.totalPages ? l.meta.page + 1 : undefined),
    enabled: tab === 'works' || tab === 'for-sale',
  });
  const message = useMutation({
    mutationFn: () => post<{ id: string }>(`/conversations/with/${username}`),
    onSuccess: (c) => router.push(`/messages/${c.id}`),
  });
  useEffect(() => {
    if (profile.data) document.title = `${profile.data.displayName} (@${profile.data.username}) · Rongtuli`;
  }, [profile.data]);

  if (profile.isLoading) return <PageLoader />;
  const p = profile.data;
  if (!p) return <Empty title="Artist not found" action={<Link href="/explore" className="btn btn-primary">Explore art</Link>} />;
  const items = works.data?.pages.flatMap((x) => x.data) ?? [];

  return (
    <div className="-mt-6">
      <div className="-mx-4 h-40 overflow-hidden bg-linear-to-br from-[#262a63] via-[#5546da] to-[#e2698d] sm:-mx-6 sm:h-56">
        {p.bannerUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.bannerUrl} alt="" className="h-full w-full object-cover" />
        )}
      </div>
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="-mt-12 shrink-0 sm:-mt-16">
          <span className="block rounded-full ring-4 ring-page">
            <Avatar name={p.displayName} username={p.username} url={p.avatarUrl} size={112} />
          </span>
        </div>
        <div className="min-w-0 flex-1 sm:pb-1">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{p.displayName}</h1>
          <p className="text-sm text-muted">
            @{p.username}
            {p.location && ` · ${p.location}`} · Joined {new Date(p.joinedAt).getFullYear()}
          </p>
          {p.bio && <p className="mt-2 max-w-xl whitespace-pre-line text-sm text-ink-2">{p.bio}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {p.isMe ? (
            <>
              <Link href="/settings" className="btn btn-soft">
                Edit profile
              </Link>
              <Link href="/upload" className="btn btn-primary">
                Upload
              </Link>
            </>
          ) : (
            <>
              <FollowButton username={p.username} following={p.isFollowing} className="btn btn-dark" onChange={(_f, n) => setFollowers(n)} />
              <button className="btn btn-soft" onClick={() => requireLogin(() => message.mutate())} disabled={message.isPending}>
                Message
              </button>
              {p.commissions.open && (
                <Link href={`/commission/${p.username}`} className="btn btn-primary">
                  Commission me
                </Link>
              )}
            </>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted">
        <span>
          <b className="text-base text-ink">{compact(p.stats.works)}</b> works
        </span>
        <span>
          <b className="text-base text-ink">{compact(followers ?? p.stats.followers)}</b> followers
        </span>
        <span>
          <b className="text-base text-ink">{compact(p.stats.following)}</b> following
        </span>
        <span>
          <b className="text-base text-ink">{compact(p.stats.sales)}</b> sales
        </span>
        {p.stats.rating !== null && (
          <span>
            <b className="text-base text-ink">{p.stats.rating}</b> from {p.stats.reviewCount} reviews
          </span>
        )}
      </div>

      <div className="mt-6">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'works', label: 'Works' },
            { value: 'for-sale', label: 'For sale' },
            { value: 'commissions', label: 'Commissions' },
            { value: 'reviews', label: 'Reviews', count: p.stats.reviewCount },
            { value: 'about', label: 'About' },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="order-2 space-y-4 lg:order-1">
          <CommissionsCard p={p} />
          {p.stats.reviewCount > 0 && (
            <section className="card p-5">
              <h2 className="font-bold">Recent reviews</h2>
              <ReviewList username={p.username} limit={3} compactView />
            </section>
          )}
          {!p.isMe && (
            <div className="px-1">
              <ReportButton targetType="USER" targetId={p.id} label="Report this account" />
            </div>
          )}
        </aside>
        <div className="order-1 min-w-0 lg:order-2">
          {(tab === 'works' || tab === 'for-sale') &&
            (works.isLoading ? (
              <PageLoader />
            ) : items.length === 0 ? (
              <Empty title={tab === 'for-sale' ? 'Nothing for sale right now' : 'No work posted yet'} />
            ) : (
              <>
                <Masonry items={items} showArtist={false} priceOnImage />
                {works.hasNextPage && (
                  <div className="flex justify-center">
                    <button className="btn btn-soft" onClick={() => works.fetchNextPage()}>
                      Load more
                    </button>
                  </div>
                )}
              </>
            ))}
          {tab === 'commissions' && (
            <div className="card p-5 text-sm text-ink-2">
              <h2 className="h2 mb-2">How commissions work</h2>
              <ol className="list-decimal space-y-1 pl-5">
                <li>You send a brief, references and how you'll use the piece.</li>
                <li>{p.displayName.split(' ')[0]} replies within {p.commissions.replyDays} days with a final quote.</li>
                <li>You pay a 50% deposit to start.</li>
                <li>You review a sketch: two rounds of changes are included.</li>
                <li>You pay the last 50% and get the full-resolution file (or the piece ships).</li>
              </ol>
              <Link href="/legal/commissions" className="link mt-3 inline-block">
                Cancellation and refund rules
              </Link>
            </div>
          )}
          {tab === 'reviews' && <ReviewList username={p.username} limit={50} />}
          {tab === 'about' && (
            <div className="card space-y-2 p-5 text-sm">
              <p className="whitespace-pre-line text-ink-2">{p.bio || 'No bio yet.'}</p>
              {p.location && <p className="text-muted">Based in {p.location}</p>}
              <p className="text-muted">Member since {date(p.joinedAt)}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
