/* Copied from frontend/src/components/loader/picture.tsx by scripts/sync-shared.ts. Edit it there. */
import { useId } from 'react';

/**
 * The loading picture: a tulip in the manner of an old botanical print. A calligraphy brush draws it
 * in one unbroken line, thick and thin as a broad nib does, and a wash of colour settles into each
 * leaf and petal as the line closes round it. Plain SVG animation, so it keeps moving while the page
 * is busy. People who prefer less motion see the finished flower.
 */

/** The line, piece by piece. Each piece starts where the one before it ended. */
const START: Point = [60, 107];
const PIECES = [
  { curve: 'C48 100 31 88 23 62C42 72 56 88 60 107', paint: 'leaf' },
  { curve: 'C64 90 78 78 101 72C95 92 80 104 60 107', paint: 'leaf' },
  { curve: 'C65 93 55 80 60 64', paint: 'stem' },
  { curve: 'C41 64 33 50 36 34C37 26 35 19 29 13C47 17 57 38 60 64', paint: 'side' },
  { curve: 'C64 38 74 17 92 13C86 19 84 26 85 34C88 50 79 64 60 64', paint: 'side' },
  { curve: 'C45 50 46 24 61 6C75 24 76 50 60 64', paint: 'front' },
] as const;

/** One set of inks per round, for the petals. */
const INKS = [
  { line: '#6b1734', side: '#b8405e', front: '#d98a7a' },
  { line: '#2b2a6b', side: '#5a58b0', front: '#9a8fd0' },
  { line: '#5a1f52', side: '#94518a', front: '#cf9a63' },
] as const;
type Ink = keyof (typeof INKS)[number];
const GREEN = { line: '#234a3a', leaf: '#6f9a7c' };
const GOLD = '#b8924a';

const DRAWING = 1.8; // Seconds.
const ROUND = 2.8; // With a moment to look at it.

/* The brush and the ink it leaves share one pace: a soft start and a soft finish. */
const PACE = [0.35, 0.1, 0.5, 1] as const;
const bezier = (t: number, a: number, b: number, from = 0, to = 1) => (1 - t) ** 3 * from + 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3 * to;
/** When, in seconds, the brush has gone this share of the way. */
function reached(share: number) {
  let t = 0;
  while (t < 1 && bezier(t, PACE[1], PACE[3]) < share) t += 0.002;
  return bezier(t, PACE[0], PACE[2]) * DRAWING;
}

type Point = [number, number];
function lengthOf(curve: string, from: Point) {
  const n = (curve.match(/[\d.]+/g) ?? []).map(Number);
  let length = 0;
  let [x0, y0] = from;
  for (let i = 0; i < n.length; i += 6) {
    let [px, py] = [x0, y0];
    for (let s = 1; s <= 60; s++) {
      const x = bezier(s / 60, n[i], n[i + 2], x0, n[i + 4]);
      const y = bezier(s / 60, n[i + 1], n[i + 3], y0, n[i + 5]);
      length += Math.hypot(x - px, y - py);
      [px, py] = [x, y];
    }
    [x0, y0] = [n[i + 4], n[i + 5]];
  }
  return { length, end: [x0, y0] as Point };
}

/** Every piece with its own path and the share of the whole line it runs between. */
const parts = (() => {
  let at = START;
  let gone = 0;
  const measured = PIECES.map((p) => {
    const { length, end } = lengthOf(p.curve, at);
    const part = { path: `M${at.join(' ')}${p.curve}`, paint: p.paint, from: gone, to: gone + length };
    at = end;
    gone += length;
    return part;
  });
  return measured.map((p) => ({ ...p, from: +(p.from / gone).toFixed(4), to: +(p.to / gone).toFixed(4) }));
})();
const LINE = `M${START.join(' ')}${PIECES.map((p) => p.curve).join('')}`;
const FLOWER_FROM = parts[3].from;
const GREEN_LINE = `M${START.join(' ')}${PIECES.slice(0, 3).map((p) => p.curve).join('')}`;
const PETAL_LINE = `${parts[3].path}${PIECES.slice(4).map((p) => p.curve).join('')}`;

/** A broad nib held at an angle: the same line, side by side, is thick one way and thin the other. */
const NIB = [-1, -0.5, 0, 0.5, 1].map((n) => `translate(${n * 0.85} ${n * -0.6})`);

const share = (seconds: number) => +(seconds / ROUND).toFixed(4);
const dur = `${ROUND}s`;
const forever = { repeatCount: 'indefinite' } as const;
const pace = { dur, ...forever, calcMode: 'spline', keyTimes: `0;${share(DRAWING)};1`, keySplines: `${PACE.join(' ')};0 0 1 1` } as const;

/** Changes a colour at the start of every round. */
function PerRound({ attribute, ink }: { attribute: string; ink: Ink }) {
  return <animate attributeName={attribute} dur={`${(ROUND * INKS.length).toFixed(1)}s`} {...forever} calcMode="discrete" values={INKS.map((c) => c[ink]).join(';')} />;
}

function Brush() {
  const petals = share(reached(FLOWER_FROM));
  return (
    <g>
      <animateMotion {...pace} path={LINE} keyPoints="0;1;1" />
      {/* Down for the whole line, then away. */}
      <animate attributeName="opacity" dur={dur} {...forever} values="1;1;0;0" keyTimes={`0;${share(DRAWING)};${share(DRAWING + 0.25)};1`} />
      <g>
        <animateTransform attributeName="transform" type="rotate" dur={dur} {...forever} values="-5;4;-6;5;0;16;16" keyTimes={`0;${share(0.45)};${share(0.9)};${share(1.35)};${share(DRAWING)};${share(DRAWING + 0.25)};1`} />
        {/* A lacquered handle, a gold collar, and bristles that come to a point. */}
        <path d="M13.2-17.6 34.5-49.5Q36.6-51.6 37.2-48.6L17.4-14.8Z" fill="#2a2230" />
        <path d="M14.6-17.4 34.6-47.8" stroke="#8d7f95" strokeWidth={0.7} strokeLinecap="round" />
        <path d="M34.5-49.5Q36.6-51.6 37.2-48.6L35.8-46.2 33-47.3Z" fill={GOLD} />
        <path d="M10.6-13.8 13.2-17.6 17.4-14.8 15-10.9Z" fill={GOLD} />
        <path d="M11.8-14 13.9-17" stroke="#f0dcae" strokeWidth={0.8} />
        <path d="M0 0C2.2-5.5 5-11 10.6-13.8L15-10.9C13-6 6.5-1.8 0 0Z" fill="#7a6552" />
        <path d="M0 0C1.4-3.6 3-6.8 5.6-9.4L9.8-5.9C7-3 3.6-1 0 0Z" fill={GREEN.line}>
          <animate
            attributeName="fill"
            dur={`${(ROUND * INKS.length).toFixed(1)}s`}
            {...forever}
            calcMode="discrete"
            values={INKS.map((c) => `${GREEN.line};${c.line}`).join(';')}
            keyTimes={INKS.flatMap((_, i) => [i, i + petals].map((t) => +(t / INKS.length).toFixed(4))).join(';')}
          />
        </path>
      </g>
    </g>
  );
}

function Flower({ moving }: { moving: boolean }) {
  const id = `loader${useId().replace(/[^a-z0-9]/gi, '')}`;
  /** Ink from `from` to `to` of the line, laid down as the brush passes. */
  const ink = (from: number, to: number) => moving && { pathLength: +(to - from).toFixed(4), strokeDasharray: '1 2', strokeDashoffset: 1 + from };
  const draw = (from: number) => moving && <animate attributeName="stroke-dashoffset" {...pace} values={`${1 + from};${from};${from}`} />;
  /** Colour gathers at the foot of a petal and thins toward its tip. */
  const wash = (name: 'side' | 'front') => (
    <linearGradient id={id + name} gradientUnits="userSpaceOnUse" x1="60" y1="66" x2="60" y2="8">
      {[0.62, 0.34, 0.12].map((opacity, i) => (
        <stop key={opacity} offset={i / 2} stopColor={INKS[0][name]} stopOpacity={opacity}>
          {moving && <PerRound attribute="stop-color" ink={name} />}
        </stop>
      ))}
    </linearGradient>
  );
  return (
    <svg viewBox="0 0 120 120" className={`h-full w-full overflow-visible ${moving ? 'motion-reduce:hidden' : 'hidden motion-reduce:block'}`} fill="none" aria-hidden>
      <defs>
        {wash('side')}
        {wash('front')}
        <linearGradient id={`${id}leaf`} gradientUnits="userSpaceOnUse" x1="60" y1="107" x2="60" y2="64">
          <stop offset="0" stopColor={GREEN.leaf} stopOpacity="0.62" />
          <stop offset="1" stopColor={GREEN.leaf} stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <g>
        {moving && <animate attributeName="opacity" dur={dur} {...forever} values="1;1;0" keyTimes={`0;${share(ROUND - 0.3)};1`} />}
        {parts.map(
          (p) =>
            p.paint !== 'stem' && (
              <path key={p.path} d={p.path} fill={`url(#${id}${p.paint})`}>
                {moving && <animate attributeName="opacity" dur={dur} {...forever} values="0;0;1;1" keyTimes={`0;${share(reached(p.from + (p.to - p.from) * 0.6))};${share(reached(p.to) + 0.25)};1`} />}
              </path>
            ),
        )}
        <g strokeWidth={0.95} strokeLinecap="round" strokeLinejoin="round">
          {NIB.map((shift) => (
            <g key={shift} transform={shift}>
              <path d={GREEN_LINE} stroke={GREEN.line} {...ink(0, FLOWER_FROM)}>
                {draw(0)}
              </path>
              <path d={PETAL_LINE} stroke={INKS[0].line} {...ink(FLOWER_FROM, 1)}>
                {draw(FLOWER_FROM)}
                {moving && <PerRound attribute="stroke" ink="line" />}
              </path>
            </g>
          ))}
        </g>
      </g>
      {moving && <Brush />}
    </svg>
  );
}

/** What every loader shows. To change the loading picture everywhere, change this file. */
export function Picture() {
  return (
    <>
      <Flower moving />
      <Flower moving={false} />
    </>
  );
}
