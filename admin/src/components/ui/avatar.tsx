/* Copied from frontend/src/components/ui/avatar.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import { initials } from '@/lib/format';

const AVATAR_COLOURS = ['#5146d9', '#13705f', '#d2551f', '#1f3a55', '#a3214a', '#7b5a12', '#6a3fb3', '#1f6f97'];

export function Avatar({
  name,
  username,
  url,
  size = 40,
  ring = false,
}: {
  name: string;
  username?: string;
  url?: string | null;
  size?: number;
  ring?: boolean;
}) {
  const key = username ?? name;
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const colour = AVATAR_COLOURS[h % AVATAR_COLOURS.length];
  const style = { width: size, height: size, fontSize: Math.max(11, size * 0.36) };
  const ringCls = ring ? 'ring-[3px] ring-surface outline-2 outline-primary/70' : '';
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" style={style} className={`shrink-0 rounded-full object-cover ${ringCls}`} />;
  }
  return (
    <span
      aria-hidden
      style={{ ...style, background: `radial-gradient(circle at 30% 25%, ${colour}cc, ${colour})` }}
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold text-white ${ringCls}`}
    >
      {initials(name)}
    </span>
  );
}
