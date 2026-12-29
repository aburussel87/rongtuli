/* Copied from frontend/src/components/skeleton/shapes.tsx by scripts/sync-shared.ts. Edit it there. */
import type { ReactNode } from 'react';

/** One grey block. Its size and corners come from `className`. */
export const Bone = ({ className = '' }: { className?: string }) => <span className={`bone ${className}`} />;

const times = (n: number, one: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => one(i));
/** Lines of text, the last one shorter. */
const Words = ({ lines = 3 }: { lines?: number }) => <div className="space-y-2.5">{times(lines, (i) => <Bone key={i} className={`h-3.5 ${i === lines - 1 ? 'w-3/5' : 'w-full'}`} />)}</div>;
const Two = ({ wide = 'w-2/5' }: { wide?: string }) => (
  <div className="min-w-0 flex-1 space-y-2">
    <Bone className={`h-4 max-w-full ${wide}`} />
    <Bone className="h-3 w-3/5 max-w-56" />
  </div>
);
const Fields = ({ n }: { n: number }) => (
  <div className="space-y-5">
    {times(n, (i) => (
      <div key={i} className="space-y-2">
        <Bone className="h-3 w-24" />
        <Bone className="h-11 w-full rounded-2xl" />
      </div>
    ))}
  </div>
);
/** A page's main part with a narrower one beside it. */
const Beside = ({ main, side }: { main: ReactNode; side: ReactNode }) => (
  <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
    <div className="min-w-0 space-y-6">{main}</div>
    <div className="min-w-0 space-y-6">{side}</div>
  </div>
);
const Panel = ({ lines = 4 }: { lines?: number }) => (
  <div className="card space-y-5 p-5 sm:p-6">
    <Bone className="h-6 w-40 max-w-full" />
    <Words lines={lines} />
  </div>
);
/** Heights for their width, so the columns end unevenly as real pictures do. */
const PICTURES = [
  ['aspect-[4/5]', 'aspect-square', 'aspect-[3/4]'],
  ['aspect-square', 'aspect-[3/4]', 'aspect-[5/4]'],
  ['aspect-[3/4]', 'aspect-[5/4]', 'aspect-[4/5]'],
  ['aspect-[5/4]', 'aspect-[4/5]', 'aspect-square'],
  ['aspect-[4/5]', 'aspect-[3/4]', 'aspect-square'],
];
/** The same number of columns as the real grid: see features/artworks/masonry.tsx. */
const COLUMN = ['flex', 'flex', 'hidden @min-[625px]:flex', 'hidden @min-[875px]:flex', 'hidden @min-[1125px]:flex'];

/** What each kind of content looks like before it is there. */
export const SHAPES = {
  /** components/layout/page-header.tsx */
  header: () => (
    <div className="mb-6 flex items-center gap-3.5 border-b border-line pb-5">
      <Bone className="size-11 shrink-0 rounded-2xl sm:size-12" />
      <div className="min-w-0 flex-1 space-y-2">
        <Bone className="h-6 w-44 max-w-full" />
        <Bone className="h-3.5 w-80 max-w-full" />
      </div>
    </div>
  ),
  title: () => <Bone className="mb-5 h-7 w-40" />,
  tabs: () => (
    <div className="mb-5 flex h-11 items-center gap-6 border-b border-line">
      {times(4, (i) => (
        <Bone key={i} className="h-4 w-20 max-w-[18%]" />
      ))}
    </div>
  ),
  chips: () => (
    <div className="mb-6 flex h-20 flex-wrap gap-2 overflow-hidden sm:h-9">
      {['w-14', 'w-24', 'w-20', 'w-20', 'w-28', 'w-28', 'w-24'].map((w, i) => (
        <Bone key={i} className={`h-9 rounded-full ${w}`} />
      ))}
    </div>
  ),
  /** Cards with a picture or an icon, two lines and a label. */
  rows: () => (
    <div className="space-y-3">
      {times(6, (i) => (
        <div key={i} className="card flex items-center gap-4 p-4">
          <Bone className="size-12 shrink-0 rounded-2xl" />
          <Two />
          <Bone className="h-7 w-20 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  ),
  /** A few lines with a photo, inside something that is there already. */
  lines: () => (
    <div className="space-y-4 py-2">
      {times(3, (i) => (
        <div key={i} className="flex items-center gap-3">
          <Bone className="size-9 shrink-0 rounded-full" />
          <Two wide="w-1/2" />
        </div>
      ))}
    </div>
  ),
  /** Pictures in uneven columns. */
  cards: () => (
    <div className="@container">
      <div className="flex items-start gap-3 min-[421px]:gap-5">
        {PICTURES.map((column, i) => (
          <div key={i} className={`min-w-0 flex-1 flex-col gap-3.5 min-[421px]:gap-5 ${COLUMN[i]}`}>
            {column.map((shape) => (
              <div key={shape} className="space-y-2">
                <Bone className={`w-full rounded-[1.25rem] ${shape}`} />
                <Bone className="h-3.5 w-3/4" />
                <Bone className="h-3 w-1/2" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  ),
  tiles: () => (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {times(6, (i) => (
        <div key={i} className="card flex items-center gap-3 p-4">
          <Bone className="size-14 shrink-0 rounded-2xl" />
          <Two wide="w-3/5" />
        </div>
      ))}
    </div>
  ),
  /** features/feed/open-for-commissions.tsx */
  artists: () => (
    <div className="card overflow-hidden px-4 py-4 sm:px-5">
      <Bone className="mb-4 h-4 w-40" />
      <div className="flex gap-3">
        {times(8, (i) => (
          <div key={i} className="flex w-16 shrink-0 flex-col items-center gap-2">
            <Bone className="size-[52px] rounded-full" />
            <Bone className="h-2.5 w-12" />
          </div>
        ))}
      </div>
    </div>
  ),
  /** The feed. */
  posts: () => (
    <div className="space-y-5">
      {times(2, (i) => (
        <div key={i} className="card overflow-hidden">
          <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
            <Bone className="size-9 shrink-0 rounded-full" />
            <Two />
          </div>
          <Bone className="aspect-[4/3] w-full rounded-none" />
          <div className="space-y-3 px-4 py-4 sm:px-5">
            <Bone className="h-6 w-28" />
            <Words lines={2} />
          </div>
        </div>
      ))}
    </div>
  ),
  jobs: () => (
    <div className="space-y-4">
      {times(4, (i) => (
        <div key={i} className="card space-y-4 p-5">
          <div className="flex justify-between gap-3">
            <Bone className="h-5 w-3/5" />
            <Bone className="h-7 w-16 shrink-0 rounded-full" />
          </div>
          <Words lines={2} />
          <Bone className="h-3.5 w-48 max-w-full" />
        </div>
      ))}
    </div>
  ),
  text: () => (
    <div className="max-w-3xl space-y-8">
      {times(3, (i) => (
        <div key={i} className="space-y-4">
          <Bone className="h-6 w-56 max-w-full" />
          <Words lines={4} />
        </div>
      ))}
    </div>
  ),
  /** One order, job, commission or case. */
  detail: () => (
    <div>
      <Bone className="mb-5 h-4 w-24" />
      <div className="mb-7 flex justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2.5">
          <Bone className="h-8 w-72 max-w-full" />
          <Bone className="h-3.5 w-40" />
        </div>
        <Bone className="h-7 w-24 shrink-0 rounded-full" />
      </div>
      <Beside
        main={
          <>
            <Panel lines={5} />
            <Panel lines={3} />
          </>
        }
        side={<Panel lines={6} />}
      />
    </div>
  ),
  /** features/artworks/artwork-view.tsx */
  art: () => (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <Bone className="aspect-[4/5] max-h-[calc(100dvh-9.5rem)] w-full rounded-[1.75rem]" />
      <div className="min-w-0 space-y-6">
        <div className="space-y-3">
          <Bone className="h-3 w-40" />
          <Bone className="h-10 w-4/5" />
        </div>
        <div className="flex items-center gap-3">
          <Bone className="size-11 shrink-0 rounded-full" />
          <Two />
          <Bone className="h-11 w-24 shrink-0 rounded-full" />
        </div>
        <Bone className="h-16 w-full rounded-2xl" />
        <Bone className="h-9 w-36" />
        <div className="flex gap-2">
          <Bone className="h-11 flex-1 rounded-full" />
          <Bone className="h-11 flex-1 rounded-full" />
        </div>
        <Words lines={5} />
      </div>
    </div>
  ),
  /** features/artists/artist-header.tsx */
  profile: () => (
    <div className="-mt-6">
      <Bone className="h-40 w-full rounded-none sm:h-56" />
      <div className="relative flex flex-col gap-4 px-4 sm:flex-row sm:items-end sm:px-6">
        <span className="-mt-12 block w-fit rounded-full bg-surface ring-4 ring-surface sm:-mt-16">
          <Bone className="size-28 rounded-full" />
        </span>
        <div className="min-w-0 flex-1 space-y-2.5">
          <Bone className="h-8 w-56 max-w-full" />
          <Bone className="h-3.5 w-40" />
        </div>
        <Bone className="h-11 w-32 rounded-full" />
      </div>
      <div className="mt-6 flex gap-6 px-4 sm:px-6">
        {times(4, (i) => (
          <Bone key={i} className="h-5 w-16" />
        ))}
      </div>
      <div className="mt-8 px-4 sm:px-6">{SHAPES.cards()}</div>
    </div>
  ),
  form: () => (
    <div className="max-w-3xl space-y-6">
      <Fields n={4} />
      <Bone className="h-12 w-44 rounded-full" />
    </div>
  ),
  /** One question with two pictures to choose from. */
  question: () => (
    <div className="mx-auto max-w-3xl">
      <Bone className="mx-auto h-7 w-60 rounded-full" />
      <Bone className="mx-auto mt-16 h-10 w-4/5 max-w-md" />
      <Bone className="mx-auto mt-6 h-4 w-3/5 max-w-sm" />
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
        <Bone className="h-28 rounded-[1.75rem] sm:h-[300px]" />
        <Bone className="h-28 rounded-[1.75rem] sm:h-[300px]" />
      </div>
    </div>
  ),
  upload: () => (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <Bone className="aspect-[4/5] max-h-[560px] w-full rounded-[1.75rem]" />
      <Fields n={6} />
    </div>
  ),
  table: () => (
    <div className="card divide-y divide-line px-4 py-2">
      {times(8, (i) => (
        <div key={i} className="flex items-center gap-6 py-4">
          <Bone className="h-4 min-w-0 flex-[2]" />
          <Bone className="hidden h-4 flex-1 sm:block" />
          <Bone className="hidden h-4 flex-1 sm:block" />
          <Bone className="h-7 w-20 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  ),
  stats: () => (
    <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {times(4, (i) => (
        <div key={i} className="card space-y-3 p-5">
          <Bone className="h-3.5 w-3/4" />
          <Bone className="h-8 w-1/2" />
        </div>
      ))}
    </div>
  ),
  panel: () => <Panel />,
  panels: () => (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
      {times(4, (i) => (
        <Panel key={i} lines={i % 2 ? 3 : 5} />
      ))}
    </div>
  ),
  /** A list with a sum beside it: the cart. */
  basket: () => <Beside main={SHAPES.rows()} side={<Panel lines={5} />} />,
  /** A form with a summary beside it: checkout, promoting. */
  order: () => <Beside main={<Fields n={5} />} side={<Panel lines={5} />} />,
  chats: () => (
    <div className="space-y-1 px-2">
      {times(8, (i) => (
        <div key={i} className="flex items-center gap-3 py-2.5">
          <Bone className="size-12 shrink-0 rounded-full" />
          <Two wide="w-1/2" />
        </div>
      ))}
    </div>
  ),
  bubbles: () => (
    <div className="space-y-4">
      {['w-1/2', 'w-1/3', 'w-2/5 ml-auto', 'w-1/4 ml-auto', 'w-3/5', 'w-1/3 ml-auto', 'w-2/5'].map((w, i) => (
        <Bone key={i} className={`h-10 rounded-[1.25rem] ${w}`} />
      ))}
    </div>
  ),
  /** features/messages/conversations.tsx */
  messenger: () => (
    <div className="flex h-[calc(100dvh-10.5rem)] overflow-hidden bg-surface sm:rounded-[var(--radius-card)] lg:h-(--panel-h)">
      <div className="w-full shrink-0 border-line pt-5 md:w-80 md:border-r">
        <Bone className="mx-4 mb-4 h-7 w-24" />
        <Bone className="mx-4 mb-3 h-10 rounded-xl" />
        <div className="px-2">{SHAPES.chats()}</div>
      </div>
      <div className="hidden min-w-0 flex-1 bg-page p-6 md:block">{SHAPES.bubbles()}</div>
    </div>
  ),
  /** Something in the middle: a receipt, or how an upload goes. */
  sheet: () => (
    <div className="mx-auto max-w-md space-y-6 py-4">
      <Bone className="h-80 w-full rounded-3xl" />
      <Bone className="mx-auto h-8 w-56 max-w-full" />
      <Bone className="mx-auto h-11 w-40 rounded-full" />
    </div>
  ),
  /** Signing in, inside its box. */
  entry: () => (
    <div className="space-y-5">
      <Bone className="h-1.5 w-14" />
      <Bone className="h-9 w-3/5" />
      <Words lines={2} />
      <Bone className="h-12 w-full rounded-2xl" />
      <Bone className="h-12 w-full rounded-2xl" />
      <Bone className="h-12 w-full rounded-2xl" />
    </div>
  ),
};
export type Shape = keyof typeof SHAPES;
