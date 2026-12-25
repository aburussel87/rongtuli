#!/usr/bin/env node
/**
 * Admin layout check: opens every panel page at phone, tablet and desktop widths and fails if any
 * page scrolls sideways, shows a client error, or logs a console error.
 *
 *   BASE=http://localhost:3001 STAFF_LOGIN=<username> STAFF_PASSWORD=<password> npm run check:layout
 *
 * Without STAFF_LOGIN only the sign-in page and the signed-out redirect are checked. Use a
 * super admin account to cover every page. CHROME_PATH reuses an installed Chromium.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:3001';
const LOGIN = process.env.STAFF_LOGIN;
const PASSWORD = process.env.STAFF_PASSWORD;
const SHOTS = process.env.SHOTS;
const WIDTHS = (process.env.WIDTHS ?? '320,375,414,768,1024,1280,1440').split(',').map(Number);
const PAGES = ['/', '/change-password', '/reports', '/users', '/artworks', '/disputes', '/orders', '/commissions', '/payouts', '/discounts', '/promotions', '/jobs', '/prices', '/plans', '/profile', '/settings', '/staff', '/audit'];

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const failures = [];
let checked = 0;

let session;
let paths = ['/login'];
if (LOGIN && PASSWORD) {
  const auth = await browser.newContext();
  const r = await auth.request.post(`${BASE}/api/auth/staff/login`, { data: { login: LOGIN, password: PASSWORD }, headers: { 'X-Requested-With': 'fetch' } });
  if (!r.ok()) throw new Error(`Login failed: ${r.status()}`);
  session = await auth.storageState();
  const get = async (p) => {
    const res = await auth.request.get(`${BASE}/api${p}`, { headers: { 'X-Requested-With': 'fetch' } });
    return res.ok() ? res.json() : null;
  };
  const extra = [];
  const firstId = async (p, prefix) => {
    const d = await get(p);
    if (d?.data?.[0]) extra.push(`${prefix}/${d.data[0].id}`);
  };
  await firstId('/admin/reports?status=&limit=1', '/reports');
  await firstId('/admin/users?limit=1', '/users');
  await firstId('/admin/orders?limit=1', '/orders');
  await firstId('/admin/disputes?limit=1', '/disputes');
  paths = [...PAGES, ...extra];
  await auth.close();
} else {
  console.log('STAFF_LOGIN not set: checking the sign-in page only.');
}

for (const width of WIDTHS) {
  const context = await browser.newContext({ viewport: { width, height: width < 768 ? 800 : 900 }, ...(session ? { storageState: session } : {}) });
  const page = await context.newPage();
  for (const path of paths) {
    const errors = [];
    const onConsole = (m) => m.type() === 'error' && !/WebSocket|socket\.io|Failed to load resource/i.test(m.text()) && errors.push(m.text());
    const onError = (e) => errors.push(e.message);
    const onResponse = (r) => {
      const url = new URL(r.url());
      if (r.status() >= 500 || (r.status() === 404 && url.origin === new URL(BASE).origin && !url.pathname.startsWith('/api/'))) errors.push(`${r.status()} ${url.pathname}`);
    };
    page.on('console', onConsole);
    page.on('pageerror', onError);
    page.on('response', onResponse);
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' }).catch((e) => errors.push(String(e)));
    await page.waitForTimeout(250);
    const result = await page.evaluate(() => {
      const over = document.scrollingElement.scrollWidth - window.innerWidth;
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
      return { over, culprit, crashed: /Application error/.test(document.body.innerText) };
    });
    checked++;
    const tag = `${String(width).padStart(4)}px ${path}`;
    if (result.over > 1) failures.push(`${tag}: scrolls sideways by ${result.over}px (${result.culprit})`);
    if (result.crashed) failures.push(`${tag}: client error`);
    for (const e of errors) failures.push(`${tag}: ${e.slice(0, 200)}`);
    if (SHOTS) {
      mkdirSync(SHOTS, { recursive: true });
      await page.screenshot({ path: `${SHOTS}/${width}-${path.replace(/[^a-z0-9]+/gi, '_') || 'home'}.png`, fullPage: true });
    }
    page.off('console', onConsole);
    page.off('pageerror', onError);
    page.off('response', onResponse);
  }
  await context.close();
}
await browser.close();

if (failures.length) {
  console.error(`✗ ${failures.length} problem(s) in ${checked} page views:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ ${checked} page views at ${WIDTHS.join(', ')}px: no sideways scroll, no errors`);
