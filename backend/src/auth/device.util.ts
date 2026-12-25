export interface DeviceInfo {
  browser: string | null;
  os: string | null;
  type: 'phone' | 'tablet' | 'computer';
}

// Order matters: most browsers also claim to be Chrome or Safari, and Android also says Linux.
const BROWSERS: [RegExp, string][] = [
  [/^TulioApp\//, 'Tulio app'],
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];
const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPod/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/CrOS/, 'ChromeOS'],
  [/Mac OS X|Macintosh/, 'Mac'],
  [/Linux/, 'Linux'],
];

const first = (list: [RegExp, string][], ua: string) => list.find(([re]) => re.test(ua))?.[1] ?? null;

/** "Chrome on Windows" from a browser's user agent, for the list of signed-in devices. */
export function describeDevice(userAgent: string | null | undefined): DeviceInfo {
  const ua = userAgent ?? '';
  const os = first(SYSTEMS, ua);
  const tablet = os === 'iPad' || (os === 'Android' && !/Mobile/.test(ua));
  return {
    browser: first(BROWSERS, ua),
    os,
    type: tablet ? 'tablet' : os === 'iPhone' || os === 'Android' ? 'phone' : 'computer',
  };
}
