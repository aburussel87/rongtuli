#!/usr/bin/env node
/**
 * Layout check: opens every main page at phone, tablet and desktop widths and fails if any page
 * scrolls sideways, shows a client error, or logs a console error.
 *
 *   BASE=http://localhost:3000 EMAIL=mira@example.com OTP_CODE=12345 npm run check:layout
 *   SHOTS=./shots npm run check:layout     # also save full-page screenshots
 *
 * Needs the API and the site running, and the demo seed (for the signed-in pages).
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:3000';
const LOGIN = process.env.LOGIN ?? 'miraokafor';
const EMAIL = process.env.EMAIL ?? 'mira@example.com';
const OTP_CODE = process.env.OTP_CODE ?? '12345';
const SHOTS = process.env.SHOTS;
const WIDTHS = (process.env.WIDTHS ?? '320,375,414,768,1024,1280,1440').split(',').map(Number);

const PUBLIC = ['/', '/explore', '/explore?commissionsOpen=true', '/artists/miraokafor', '/login', '/signup', '/legal/commissions', '/legal/privacy', '/about', '/help'];
const PRIVATE = [
  '/upload',
  '/cart',
  '/checkout',
  '/orders',
  '/commissions',
  '/messages',
  '/notifications',
  '/saved',
  '/following',
  '/settings',
  '/studio',
  '/studio/orders',
  '/studio/artworks',
  '/studio/commissions',
  '/studio/payouts',
];

// CHROME_PATH lets you reuse an already-installed Chromium instead of `npx playwright install`.
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const failures = [];
let checked = 0;

async function discover(request) {
  // Add one real detail page of each kind so they are checked too.
  const extra = [];
  const get = async (p) => {
    const r = await request.get(`${BASE}/api${p}`, { headers: { 'X-Requested-With': 'fetch' } });
    return r.ok() ? r.json() : null;
  };
  const arts = await get('/artworks?limit=1');
  if (arts?.data?.[0]) extra.push(`/art/${arts.data[0].slug}`);
  const com = await get('/commissions?role=artist&limit=1');
  if (com?.data?.[0]) extra.push(`/commissions/${com.data[0].id}`);
  const sales = await get('/studio/orders?limit=1');
  if (sales?.data?.[0]) extra.push(`/studio/orders/${sales.data[0].id}`);
  const convs = await get('/conversations');
  if (convs?.[0]) extra.push(`/messages/${convs[0].id}`);
  const comInfo = await get('/artists?commissionsOpen=true&limit=5');
  const other = comInfo?.data?.find((a) => a.username !== LOGIN);
  if (other) extra.push(`/commission/${other.username}`);
  return extra;
}

// Sign in once with an email code (rate limited) and reuse the session cookie for every width.
const auth = await browser.newContext();
const headers = { 'X-Requested-With': 'fetch' };
const sent = await auth.request.post(`${BASE}/api/auth/email-code`, { data: { email: EMAIL }, headers });
if (!sent.ok()) throw new Error(`Sending a code to ${EMAIL} failed: ${sent.status()}`);
const login = await auth.request.post(`${BASE}/api/auth/email-code/verify`, { data: { email: EMAIL, code: OTP_CODE }, headers });
if (!login.ok()) throw new Error(`Sign-in as ${EMAIL} failed: ${login.status()}`);
const session = await auth.storageState();
const discovered = await discover(auth.request);
await auth.close();

async function run(width, signedIn) {
  const context = await browser.newContext({
    viewport: { width, height: width < 768 ? 800 : 900 },
    ...(signedIn ? { storageState: session } : {}),
  });
  const page = await context.newPage();
  const paths = signedIn ? [...PRIVATE, ...discovered] : PUBLIC;
  for (const path of paths) {
    const errors = [];
    // API 4xx answers (signed out, empty cart…) are normal states the page handles; the browser's
    // generic "Failed to load resource" line is judged by status in onResponse instead.
    const onConsole = (m) => m.type() === 'error' && !/WebSocket|socket\.io|Failed to load resource/i.test(m.text()) && errors.push(m.text());
    const onResponse = (r) => {
      const url = new URL(r.url());
      if (r.status() >= 500 || (r.status() === 404 && url.origin === new URL(BASE).origin && !url.pathname.startsWith('/api/'))) {
        errors.push(`${r.status()} ${url.pathname}`);
      }
    };
    page.on('response', onResponse);
    const onError = (e) => errors.push(e.message);
    page.on('console', onConsole);
    page.on('pageerror', onError);
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' }).catch((e) => errors.push(String(e)));
    await page.waitForTimeout(250);
    const result = await page.evaluate(() => {
      const doc = document.scrollingElement;
      const over = doc.scrollWidth - window.innerWidth;
      // Name the widest offender to make fixes quick.
      let culprit = null;
      if (over > 1) {
        for (const el of document.querySelectorAll('body *')) {
          const r = el.getBoundingClientRect();
          if (r.right > window.innerWidth + 1 && r.width > 0 && getComputedStyle(el).position !== 'fixed') {
            culprit = `${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 4).join('.')}`;
            break;
          }
        }
      }
      const crashed = !!document.querySelector('nextjs-portal') || /Application error/.test(document.body.innerText);
      return { over, culprit, crashed };
    });
    checked++;
    const tag = `${String(width).padStart(4)}px ${signedIn ? 'in ' : 'out'} ${path}`;
    if (result.over > 1) failures.push(`${tag}: scrolls sideways by ${result.over}px (${result.culprit})`);
    if (result.crashed) failures.push(`${tag}: client error`);
    for (const e of errors) failures.push(`${tag}: ${e.slice(0, 200)}`);
    if (SHOTS) {
      mkdirSync(SHOTS, { recursive: true });
      await page.screenshot({ path: `${SHOTS}/${width}-${signedIn ? 'in' : 'out'}-${path.replace(/[^a-z0-9]+/gi, '_') || 'home'}.png`, fullPage: true });
    }
    page.off('console', onConsole);
    page.off('pageerror', onError);
    page.off('response', onResponse);
  }
  await context.close();
}

for (const w of WIDTHS) {
  await run(w, false);
  await run(w, true);
}
await browser.close();

if (failures.length) {
  console.error(`✗ ${failures.length} problem(s) in ${checked} page views:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ ${checked} page views at ${WIDTHS.join(', ')}px: no sideways scroll, no errors`);
