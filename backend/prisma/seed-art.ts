/**
 * Generates the abstract sample artworks used by the seed (the same shapes as the UI mockups),
 * so the demo site has real images without shipping binary files in the repo.
 */

const blur = (id: string, amount = 6) =>
  `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${amount}"/></filter>`;

export type ArtKey =
  | 'dusk'
  | 'teaBreak'
  | 'nightHeron'
  | 'kilnStudy'
  | 'greenFold'
  | 'orangeHour'
  | 'splitSky'
  | 'sunSpiral'
  | 'marigold'
  | 'harbour'
  | 'twoMoons'
  | 'hillStripe'
  | 'banner'
  | 'sketch';

function stripes(w: number, h: number, a: string, b: string, band: number) {
  const lines: string[] = [];
  for (let x = -h; x < w + h; x += band * 2) {
    lines.push(`<polygon points="${x},0 ${x + band},0 ${x + band + h},${h} ${x + h},${h}" fill="${b}"/>`);
  }
  return `<rect width="${w}" height="${h}" fill="${a}"/>${lines.join('')}`;
}

function conic(w: number, h: number) {
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.hypot(w, h);
  const stops = ['#e8542e', '#f0a33c', '#f3c24a', '#c9a780', '#7f6fd0', '#3b35d6', '#8c4fb3', '#d8505a', '#e8542e'];
  const wedges: string[] = [];
  const n = 180;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const seg = t * (stops.length - 1);
    const idx = Math.floor(seg);
    const mix = seg - idx;
    const c = lerpColor(stops[idx], stops[idx + 1], mix);
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1.2) / n) * Math.PI * 2;
    wedges.push(
      `<polygon points="${cx},${cy} ${cx + r * Math.cos(a0)},${cy + r * Math.sin(a0)} ${cx + r * Math.cos(a1)},${cy + r * Math.sin(a1)}" fill="${c}"/>`,
    );
  }
  return wedges.join('');
}

function lerpColor(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `#${pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

export function artSvg(key: ArtKey): { svg: string; width: number; height: number } {
  switch (key) {
    case 'dusk': {
      const [w, h] = [1200, 1500];
      return {
        width: w,
        height: h,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>
          <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#262a63"/><stop offset=".55" stop-color="#5546da"/><stop offset="1" stop-color="#e2698d"/></linearGradient>${blur('b', 5)}</defs>
          <rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="${w * 0.68}" cy="${h * 0.27}" r="${w * 0.17}" fill="#f8d778" filter="url(#b)"/></svg>`,
      };
    }
    case 'banner': {
      const [w, h] = [2000, 560];
      return {
        width: w,
        height: h,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#262a63"/><stop offset=".6" stop-color="#5546da"/><stop offset="1" stop-color="#e2698d"/></linearGradient>${blur('b', 6)}</defs>
          <rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="${w * 0.78}" cy="${h * 0.32}" r="${h * 0.3}" fill="#f8d778" filter="url(#b)"/></svg>`,
      };
    }
    case 'teaBreak':
    case 'twoMoons': {
      const [w, h] = key === 'teaBreak' ? [1200, 1200] : [1200, 1700];
      return {
        width: w,
        height: h,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${blur('b', 3)}</defs>
          <rect width="${w}" height="${h}" fill="#f1e6d2"/>
          <circle cx="${w * 0.75}" cy="${h * 0.3}" r="${w * 0.2}" fill="#e3572f" filter="url(#b)"/>
          <circle cx="${w * 0.25}" cy="${h * 0.72}" r="${w * 0.25}" fill="#3a34d4" filter="url(#b)"/></svg>`,
      };
    }
    case 'nightHeron':
    case 'harbour': {
      const [w, h] = key === 'nightHeron' ? [1600, 1200] : [1200, 900];
      return {
        width: w,
        height: h,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>
          <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d2a49"/><stop offset="1" stop-color="#4a4080"/></linearGradient>${blur('b', 3)}</defs>
          <rect width="${w}" height="${h}" fill="url(#g)"/>
          <circle cx="${w * 0.22}" cy="${h * 0.2}" r="${w * 0.05}" fill="#fff" filter="url(#b)"/>
          <circle cx="${w * 0.5}" cy="${h * 1.15}" r="${w * 0.48}" fill="#f2a1b5" filter="url(#b)"/></svg>`,
      };
    }
    case 'kilnStudy':
    case 'hillStripe': {
      const [w, h] = key === 'kilnStudy' ? [1200, 1600] : [1200, 1200];
      return {
        width: w,
        height: h,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${stripes(w, h, '#ead9b8', '#2e7d63', 70)}</svg>`,
      };
    }
    case 'greenFold': {
      const [w, h] = [1200, 900];
      return {
        width: w,
        height: h,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfeadd"/><stop offset="1" stop-color="#7cc2a3"/></linearGradient></defs>
          <rect width="${w}" height="${h}" fill="url(#g)"/>
          <polygon points="${w * 0.7},0 ${w},0 ${w},${h * 0.35} ${w * 0.45},${h} 0,${h} 0,${h * 0.92}" fill="#0f6b59"/></svg>`,
      };
    }
    case 'orangeHour':
    case 'marigold': {
      const [w, h] = key === 'orangeHour' ? [1200, 1200] : [1200, 1500];
      return {
        width: w,
        height: h,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>
          <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e5602e"/><stop offset="1" stop-color="#f2b33b"/></linearGradient>${blur('b', 4)}</defs>
          <rect width="${w}" height="${h}" fill="url(#g)"/>
          <circle cx="${w * 0.35}" cy="${h * 0.6}" r="${w * 0.2}" fill="#fff0cf" filter="url(#b)"/></svg>`,
      };
    }
    case 'splitSky': {
      const [w, h] = [1200, 1500];
      return {
        width: w,
        height: h,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
          <rect width="${w}" height="${h}" fill="#f8c6d2"/>
          <polygon points="0,${h * 0.62} ${w},${h * 0.35} ${w},${h} 0,${h}" fill="#1e3a55"/></svg>`,
      };
    }
    case 'sunSpiral': {
      const [w, h] = [1200, 1200];
      return {
        width: w,
        height: h,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${conic(w, h)}</svg>`,
      };
    }
    case 'sketch': {
      const [w, h] = [1400, 1000];
      const hatch = Array.from({ length: 60 }, (_, i) => `<line x1="${i * 40 - h}" y1="${h}" x2="${i * 40}" y2="0" stroke="#d9ccb0" stroke-width="2" opacity=".5"/>`).join('');
      return {
        width: w,
        height: h,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
          <rect width="${w}" height="${h}" fill="#f1e8d6"/>${hatch}
          <g fill="none" stroke="#2a2440" stroke-width="5" stroke-linecap="round">
            <path d="M600 610 C 560 470 600 380 700 380 C 800 380 840 470 800 610"/>
            <path d="M612 420 L 585 345 L 650 388"/>
            <path d="M752 388 L 812 340 L 800 425"/>
            <circle cx="670" cy="470" r="7"/><circle cx="735" cy="470" r="7"/>
          </g></svg>`,
      };
    }
  }
}
