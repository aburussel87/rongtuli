/* Copied from frontend/src/components/motion/ribbon.ts by scripts/sync-shared.ts. Edit it there. */
export interface Bristle {
  /** How it follows the hand. */
  pull: number;
  drag: number;
  width: number;
  /** How far to the side of the hand it sits. */
  side: number;
  /** 0 to 4: one of the five paints, or a blend of two when in between. */
  paint: number;
}

/** One broad bristle for each paint. */
const BROAD: Bristle[] = [58, 42, 29, 17, 8].map((width, i) => ({ pull: [0.045, 0.055, 0.066, 0.078, 0.09][i], drag: 0.86 - i * 0.01, width, side: (i - 2) * 14, paint: i }));

/** Many fine hairs across a band this wide, their paints melting into each other. */
export const silk = (hairs: number, band: number): Bristle[] =>
  Array.from({ length: hairs }, (_, i) => {
    const at = i / (hairs - 1);
    return { pull: 0.075 + at * 0.02, drag: 0.84, width: (band / hairs) * 1.9, side: (at - 0.5) * band, paint: at * 4 };
  });

const STEP = 16; // Milliseconds.

interface Options {
  bristles?: Bristle[];
  /** Which way the brush is held, as an angle. Turning it twists the ribbon. */
  angle?: (now: number) => number;
  /** Where the ribbon crosses itself, the newer part passes over the older one with a thin gap this wide. */
  gap?: number;
  /** Where the hand is at a moment, in pixels from the canvas's corner. */
  hand: (now: number, width: number, height: number) => { x: number; y: number };
  /** The brush's size for this canvas. 1 is the big one on the home page. */
  size?: (width: number) => number;
  /** How quickly the bristles follow. Above 1 they keep closer to the hand. */
  grip?: number;
  /** How many steps of paint stay wet. */
  length?: number;
  /** The same for people who prefer less motion, who see one still picture. */
  stillLength?: number;
}

/** Paints a wet, five-coloured ribbon that follows a hand. Returns the function that stops it. */
export function runRibbon(canvas: HTMLCanvasElement, { bristles: brush = BROAD, angle = () => Math.PI / 2, gap, hand, size = () => 1, grip = 1, length = 90, stillLength = length }: Options) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const steps = still ? stillLength : length;
  const ratio = Math.min(2, devicePixelRatio);
  let [w, h, scale, frame, clock] = [0, 0, 1, 0, 0];
  let paints: string[] = [];
  let bristles: { x: number; y: number; vx: number; vy: number; trail: [number, number][] }[] = [];

  const move = (now: number) => {
    const to = hand(now, w, h);
    const [across, down] = [Math.cos(angle(now)) * scale, Math.sin(angle(now)) * scale];
    bristles.forEach((b, i) => {
      const { drag, side } = brush[i];
      const pull = brush[i].pull * grip;
      b.vx = (b.vx + (to.x + side * across - b.x) * pull) * drag;
      b.vy = (b.vy + (to.y + side * down - b.y) * pull) * drag;
      b.x += b.vx;
      b.y += b.vy;
      b.trail.push([b.x, b.y]);
      if (b.trail.length > steps) b.trail.shift();
    });
  };
  /** One step of one bristle, or only the first `part` of it. */
  const stroke = (i: number, p: number, part = 1) => {
    const { trail } = bristles[i];
    const [from, to] = [trail[p - 1], trail[p]];
    ctx.strokeStyle = paints[i];
    ctx.lineWidth = (brush[i].width * Math.sin((p / trail.length) * Math.PI * 0.8) + 0.5) * scale;
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.lineTo(from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part);
    ctx.stroke();
  };
  /** Whether the ribbon at `p` lies over a much older part of itself. */
  const crosses = (p: number) => {
    const { trail } = bristles[bristles.length >> 1];
    const reach = Math.abs(brush[0].side) * 2.2 * scale;
    for (let old = p - 25; old > 0; old -= 3) if (Math.hypot(trail[p][0] - trail[old][0], trail[p][1] - trail[old][1]) < reach) return true;
    return false;
  };
  /** Wipes what lies under the ribbon a little ahead of where it is being painted. */
  const wipe = (p: number, edge: number) => {
    const [first, last] = [bristles[0].trail, bristles[bristles.length - 1].trail];
    if (p >= first.length - 4 || !crosses(p)) return;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'butt';
    ctx.lineWidth = edge * 2 * scale;
    ctx.beginPath();
    ctx.moveTo(...first[p - 1]);
    for (const at of [first[p], last[p], last[p - 1]]) ctx.lineTo(...at);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'round';
  };
  const paint = () => {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    const points = bristles[0].trail.length;
    if (gap === undefined) {
      for (let i = 0; i < brush.length; i++) for (let p = 1; p < points; p++) stroke(i, p);
      return;
    }
    // The hairs at the sides end a little sooner, so the front is round.
    const ends = brush.map(({ side }) => points - 1 - 8 * (1 - Math.sqrt(1 - Math.min(1, Math.abs(side / brush[0].side)) ** 2)));
    for (let p = 1; p < points; p++) {
      wipe(p + 9, gap);
      for (let i = 0; i < brush.length; i++) if (p - 1 < ends[i]) stroke(i, p, Math.min(1, ends[i] - p + 1));
    }
  };
  const tick = (now: number) => {
    // The same pace on a 60 Hz and a 120 Hz screen.
    if (now - clock > STEP - 2) {
      clock = now;
      move(now);
      paint();
    }
    frame = requestAnimationFrame(tick);
  };
  const sizes = new ResizeObserver(() => {
    [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (!w || !h) return;
    scale = size(w);
    [canvas.width, canvas.height] = [w * ratio, h * ratio];
    const style = getComputedStyle(canvas);
    const pure = [1, 2, 3, 4, 5].map((n) => style.getPropertyValue(`--paint-${n}`).trim());
    paints = brush.map(({ paint: at }) => {
      const i = Math.min(3, Math.floor(at));
      return at === i ? pure[i] : `color-mix(in oklab, ${pure[i + 1]} ${Math.round((at - i) * 100)}%, ${pure[i]})`;
    });
    // Starts with paint already on the canvas, up to this very moment.
    const now = performance.now();
    const before = now - (steps + 60) * STEP;
    bristles = brush.map(() => ({ ...hand(before, w, h), vx: 0, vy: 0, trail: [] }));
    for (let t = before; t < now; t += STEP) move(t);
    paint();
  });
  // Rests while it is off screen; the browser already pauses it in a hidden tab.
  const seen = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting && !still) frame = requestAnimationFrame(tick);
  });
  sizes.observe(canvas);
  seen.observe(canvas);
  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    seen.disconnect();
  };
}
