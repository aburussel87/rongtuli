// The monetization policy end to end against a running API with seeded demo members: free by
// default, then with prices switched on. It changes prices, so run it on a throwaway, freshly seeded database.
// Usage: STAFF_USER=… STAFF_PASS=… ALLOW_PRICE_CHANGES=1 node scripts/monetization.mjs
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { demoLogin } from './demo-login.mjs';

if (!process.env.ALLOW_PRICE_CHANGES) throw new Error('This changes prices. Set ALLOW_PRICE_CHANGES=1 on a throwaway database.');
const API = process.env.API ?? 'http://localhost:4000/api';
let passed = 0;
const ok = (cond, msg) => {
  if (!cond) throw new Error(`✖ ${msg}`);
  passed++;
  console.log(`  ✔ ${msg}`);
};

async function raw(token, method, path, body, headers = {}) {
  const isForm = body instanceof FormData;
  const res = await fetch(API + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : await res.arrayBuffer();
  return { status: res.status, data };
}
async function call(...args) {
  const { status, data } = await raw(...args);
  if (status >= 400) throw new Error(`${args[1]} ${args[2]} → ${status} ${JSON.stringify(data)}`);
  return data;
}
const refused = async (expected, msg, ...args) => {
  const { status, data } = await raw(...args);
  ok(status === expected, `${msg} (${status}${data?.message ? `: ${data.message}` : ''})`);
};

const picture = await sharp({ create: { width: 900, height: 700, channels: 3, background: '#e4572e' } }).webp().toBuffer();
const form = (field, extra = {}) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(extra)) fd.append(k, v);
  fd.append(field, new Blob([picture], { type: 'image/webp' }), 'art.webp');
  return fd;
};

const staffRes = await fetch(`${API}/auth/staff/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ login: process.env.STAFF_USER, password: process.env.STAFF_PASS }),
});
const staffCookie = staffRes.headers.getSetCookie().map((c) => c.split(';')[0]).find((c) => c.includes('staff'));
if (!staffCookie) throw new Error(`Staff sign-in failed: ${staffRes.status} ${await staffRes.text()}`);
const staff = staffCookie.slice(staffCookie.indexOf('=') + 1);

const sam = await demoLogin(API, 'sam.buyer');
const mira = await demoLogin(API, 'miraokafor');
const dev = await demoLogin(API, 'devkapoor');
const jin = await demoLogin(API, 'jinpark.art');
const tomas = await demoLogin(API, 'tomasdraws');
const prices = (body) => call(staff, 'PUT', '/admin/pricing', body);
const day = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const CHARGES = ['monthlyCents', 'artworkDayCents', 'profileDayCents', 'jobDayCents', 'adDayCents', 'protectFeeBps', 'paymentFeeBps', 'creditsPerApplication'];
const NOT_FREE = Object.fromEntries(CHARGES.map((k) => [k, false]));
const NO_COMPARE = Object.fromEntries(CHARGES.map((k) => [k, 0]));
const FREE = {
  free: NOT_FREE, compare: NO_COMPARE,
  freeFrom: null, freeUntil: null, monthlyCents: 0, graceDays: 0, artworkDayCents: 0, profileDayCents: 0, jobDayCents: 0, adDayCents: 0,
  protectFeeBps: 0, protectFeePayer: 'BUYER', paymentFeeBps: 0, paymentFeePayer: 'BUYER', autoConfirmDays: 7, evidenceDays: 3, decisionDays: 7, creditsPerApplication: 0,
};

const moons = await call(sam, 'GET', '/artworks/two-moons');
const print = moons.listings.find((l) => l.type === 'PRINT');
const items = [{ listingId: print.id, quantity: 1 }];
const shipping = { name: 'Sam Carter', street: '1 Example Street', city: 'Manchester', postcode: 'M1 1AA', country: 'United Kingdom' };
const buy = async () => (await call(sam, 'POST', '/checkout', { items, contactEmail: 'sam@example.com', shipping })).orders[0].id;

const earned = async () => (await call(staff, 'GET', '/admin/pricing')).revenue;
const start = await earned();

console.log('Free for now');
const free = await call(null, 'GET', '/pricing');
ok(CHARGES.every((k) => free[k] === 0), 'every price starts at zero');
ok((await call(mira, 'GET', '/plan')).status === 'FREE', 'the artist plan is free');
await refused(400, 'nothing to pay', mira, 'POST', '/plan/pay');
const q0 = await call(sam, 'POST', '/checkout/quote', { items });
ok(q0.feeCents === 0 && q0.totalCents === print.priceCents + print.shippingCents, 'no fee at checkout');

console.log('Prices belong to staff');
await refused(403, 'a member cannot change prices', mira, 'PUT', '/admin/pricing', { monthlyCents: 1 });
await refused(401, 'a visitor cannot see plans', null, 'GET', '/admin/plans');
await refused(400, 'a fee above 30% is refused', staff, 'PUT', '/admin/pricing', { protectFeeBps: 5000 });
await refused(400, 'a negative price is refused', staff, 'PUT', '/admin/pricing', { monthlyCents: -5 });

try {
  console.log('Tulio Protect fees');
  await prices({ protectFeeBps: 500, paymentFeeBps: 185 });
  const q1 = await call(sam, 'POST', '/checkout/quote', { items });
  const protect = Math.round(print.priceCents * 0.05);
  const pay = Math.round((print.priceCents + print.shippingCents + protect) * 0.0185);
  ok(q1.feeCents === protect + pay && q1.totalCents === q0.totalCents + protect + pay, `buyer pays 5% + 1.85%: ${protect} + ${pay} cents, shown before paying`);
  const order = await buy();
  let o = await call(tomas, 'GET', `/orders/${order}`);
  ok(o.payoutCents === print.priceCents + print.shippingCents, 'the seller keeps the whole price');

  await refused(409, 'buyer cannot confirm before it is sent', sam, 'POST', `/orders/${order}/confirm`);
  await refused(404, 'buyer cannot mark it delivered for the seller', sam, 'POST', `/orders/${order}/delivered`);
  await call(tomas, 'POST', `/orders/${order}/delivered`);
  await refused(404, 'the seller cannot confirm for the buyer', tomas, 'POST', `/orders/${order}/confirm`);
  o = await call(sam, 'GET', `/orders/${order}`);
  ok(o.canConfirm && o.autoConfirmAt && o.platformFeeCents === undefined && o.payouts === undefined, 'buyer sees when silence counts as yes, and no seller figures');
  const twice = await Promise.all([raw(sam, 'POST', `/orders/${order}/confirm`), raw(sam, 'POST', `/orders/${order}/confirm`)]);
  o = await call(tomas, 'GET', `/orders/${order}`);
  ok(twice.filter((r) => r.status === 200).length === 1 && o.payouts.length === 1, 'confirming twice at once pays the seller once');
  await refused(400, 'no case after the payment is released', sam, 'POST', '/disputes', { orderId: order, kind: 'OTHER', reason: 'Changed my mind about this one' });

  await prices({ protectFeePayer: 'SELLER', paymentFeePayer: 'SELLER' });
  const q2 = await call(sam, 'POST', '/checkout/quote', { items });
  ok(q2.feeCents === 0 && q2.sellers[0].fees.sellerCents > 0, 'fees can move to the seller');
  const order2 = await buy();
  o = await call(tomas, 'GET', `/orders/${order2}`);
  ok(o.payoutCents === print.priceCents + print.shippingCents - q2.sellers[0].fees.sellerCents, 'then they come out of the seller’s payment');

  console.log('Cases');
  await refused(400, 'a case needs a reason from the list', sam, 'POST', '/disputes', { orderId: order2, reason: 'It never arrived at my door' });
  const opened = await Promise.all([1, 2].map(() => raw(sam, 'POST', '/disputes', { orderId: order2, kind: 'NOT_DELIVERED', reason: 'It never arrived at my door' })));
  ok(opened.filter((r) => r.status === 201).length === 1, 'opening twice at once makes one case');
  const kase = opened.find((r) => r.status === 201).data.id;
  await refused(409, 'the seller cannot cancel during a case', tomas, 'POST', `/orders/${order2}/cancel`, {});
  let d = await call(tomas, 'POST', `/disputes/${kase}/evidence`, form('files', { body: 'Here is the postal receipt.' }));
  ok(d.evidence.length === 1 && d.evidence[0].files.length === 1 && d.evidenceDueAt && d.decisionDueAt, 'the seller adds a note and a photo, with a deadline');
  ok(!JSON.stringify(d).includes('"path"') && d.order.paymentRef === undefined, 'no storage paths or payment references leak');
  const fileUrl = d.evidence[0].files[0].url.replace('/api', '');
  ok((await call(sam, 'GET', fileUrl)).byteLength > 100, 'the other side can open the photo');
  await refused(404, 'an outsider cannot', mira, 'GET', fileUrl);
  await refused(404, 'nor add evidence', mira, 'POST', `/disputes/${kase}/evidence`, form('files'));
  await refused(400, 'empty evidence is refused', sam, 'POST', `/disputes/${kase}/evidence`, { body: '  ' });
  await refused(400, 'a split needs less than everything', staff, 'POST', `/admin/disputes/${kase}/decide`, { outcome: 'PARTIAL_REFUND', refundCents: 9_999_999, note: 'too much' });
  const decided = await Promise.all([1, 2].map(() => raw(staff, 'POST', `/admin/disputes/${kase}/decide`, { outcome: 'PARTIAL_REFUND', refundCents: 500, note: 'Arrived late, half agreed' })));
  ok(decided.filter((r) => r.status === 200).length === 1, 'deciding twice at once counts once');
  o = await call(tomas, 'GET', `/orders/${order2}`);
  ok(o.status === 'COMPLETED' && o.refundCents === 500 && o.payouts.length === 1 && o.payouts[0].amountCents === o.payoutCents - 500, 'split: the buyer gets $5.00, the seller the rest');
  await refused(409, 'evidence closes with the decision', sam, 'POST', `/disputes/${kase}/evidence`, { body: 'One more thing' });

  console.log('Commission, paid in full');
  await prices({ protectFeePayer: 'BUYER', paymentFeeBps: 0 });
  const info = await call(sam, 'GET', '/artists/jinpark.art/commission-info');
  const request = async () => {
    const c = await call(sam, 'POST', '/commissions', { artistUsername: 'jinpark.art', packageId: info.packages[0].id, brief: 'A small heron on a dark blue night.', intendedUse: 'PERSONAL' });
    return call(jin, 'POST', `/commissions/${c.id}/quote`, { quoteCents: 5000, dueDate: day(10) });
  };
  let c = await request();
  c = await call(sam, 'GET', `/commissions/${c.id}`);
  ok(c.owedCents === 5000 && c.buyerFeeCents === 250 && c.artistFeeCents === undefined, 'the buyer sees price and fee before paying');
  const paid = await Promise.all([1, 2].map(() => raw(sam, 'POST', `/commissions/${c.id}/accept`)));
  ok(paid.filter((r) => r.status === 200 || r.status === 201).length === 1, 'paying twice at once charges once');
  await refused(409, 'after paying, the buyer cannot just cancel', sam, 'POST', `/commissions/${c.id}/cancel`, {});
  const cc = (await call(sam, 'POST', '/disputes', { commissionId: c.id, kind: 'NOT_AS_AGREED', reason: 'The artist stopped answering me' })).id;
  await refused(409, 'work stops while a case is open', jin, 'POST', `/commissions/${c.id}/sketch`, form('file'));
  ok((await call(staff, 'GET', `/disputes/${cc}`)).conversationId === c.conversationId, 'staff get the chat where it was agreed');
  await call(staff, 'POST', `/admin/disputes/${cc}/decide`, { outcome: 'REFUNDED', note: 'No work was delivered' });
  c = await call(sam, 'GET', `/commissions/${c.id}`);
  ok(c.status === 'CANCELLED' && c.refundCents === 5250, 'a full refund includes the fee');
  c = await request();
  await call(sam, 'POST', `/commissions/${c.id}/accept`);
  c = await call(jin, 'POST', `/commissions/${c.id}/cancel`, { reason: 'I broke my wrist' });
  ok(c.status === 'CANCELLED' && c.refundCents === 5250, 'an artist who cancels gives everything back');

  console.log('Jobs board');
  await prices({ creditsPerApplication: 2 });
  await refused(401, 'visitors cannot post', null, 'POST', '/jobs', {});
  await refused(400, 'budget must make sense', dev, 'POST', '/jobs', { title: 'Album cover art', description: 'A wide empty salt flat at dawn for our first EP.', category: 'PAINTING', budgetMinCents: 9000, budgetMaxCents: 5000, deadline: day(5) });
  const newJob = (extra = {}) => call(dev, 'POST', '/jobs', { title: 'Album cover art', description: 'A wide empty salt flat at dawn for our first EP.', category: 'PAINTING', budgetMinCents: 5000, budgetMaxCents: 9000, deadline: day(5), ...extra });
  const job = await newJob({ maxApplications: 1 });
  const seen = await call(null, 'GET', `/jobs/${job.id}`);
  ok(seen.applicationCount === 0 && seen.openSpots === 1 && seen.applications.length === 0, 'anyone sees the figures before applying');
  const offer = { message: 'I paint wide empty places all the time.', priceCents: 7000, dueDate: day(20) };
  await refused(400, 'no credits, no application', mira, 'POST', `/jobs/${job.id}/apply`, offer);
  await refused(400, 'you cannot apply to your own job', dev, 'POST', `/jobs/${job.id}/apply`, offer);

  const pack = await call(staff, 'POST', '/admin/credit-packs', { credits: 5, priceCents: 300 });
  const clientId = randomUUID();
  await Promise.all([1, 2].map(() => raw(mira, 'POST', '/credits/buy', { packId: pack.id, clientId })));
  ok((await call(mira, 'GET', '/credits')).balance === 5, 'buying a pack twice at once adds it once');
  await call(jin, 'POST', '/credits/buy', { packId: pack.id, clientId: randomUUID() });
  const race = await Promise.all([raw(mira, 'POST', `/jobs/${job.id}/apply`, offer), raw(jin, 'POST', `/jobs/${job.id}/apply`, offer)]);
  ok(race.filter((r) => r.status === 201).length === 1, 'two artists, one spot: one gets it');
  const total = (await call(mira, 'GET', '/credits')).balance + (await call(jin, 'GET', '/credits')).balance;
  ok(total === 8, 'only the one who applied spent credits');
  let posterView = await call(dev, 'GET', `/jobs/${job.id}`);
  const winner = race[0].status === 201 ? mira : jin;
  const loser = winner === mira ? jin : mira;
  ok(posterView.applications.length === 1 && (await call(loser, 'GET', `/jobs/${job.id}`)).applications.length === 0, 'only the poster reads applications');
  await refused(404, 'only the poster can choose', loser, 'POST', `/jobs/${job.id}/applications/${posterView.applications[0].id}/choose`);
  const { commissionId } = await call(dev, 'POST', `/jobs/${job.id}/applications/${posterView.applications[0].id}/choose`);
  c = await call(dev, 'GET', `/commissions/${commissionId}`);
  ok(c.status === 'QUOTED' && c.quoteCents === 7000 && c.actions.accept, 'the job is now a commission to pay');
  await refused(409, 'cannot reopen while it runs', dev, 'POST', `/jobs/${job.id}/reopen`);
  await call(winner, 'POST', `/commissions/${commissionId}/decline`, {});
  ok((await call(dev, 'POST', `/jobs/${job.id}/reopen`)).status === 'OPEN', 'the artist backed out: the job can go back up');

  const bad = await newJob();
  const before = (await call(mira, 'GET', '/credits')).balance;
  await call(mira, 'POST', `/jobs/${bad.id}/apply`, offer);
  await call(tomas, 'POST', '/reports', { targetType: 'JOB', targetId: bad.id, reason: 'OFF_PLATFORM' });
  await call(staff, 'POST', `/admin/jobs/${bad.id}/remove`, { note: 'Asks artists to pay outside Tulio' });
  await refused(409, 'removing twice does nothing', staff, 'POST', `/admin/jobs/${bad.id}/remove`, { note: 'again' });
  ok((await call(mira, 'GET', '/credits')).balance === before, 'a removed job gives the credits back');
  await refused(404, 'and it is gone for others', sam, 'GET', `/jobs/${bad.id}`);

  console.log('Promotion');
  await prices({ artworkDayCents: 100 });
  await refused(404, 'only your own work', jin, 'POST', '/promotions', { kind: 'ARTWORK', targetId: moons.id, days: 7 });
  let promos = await call(tomas, 'POST', '/promotions', { kind: 'ARTWORK', targetId: moons.id, days: 7 });
  ok(promos[0].status === 'ACTIVE' && promos[0].totalCents === 700, '7 days at $1.00 cost $7.00');
  await refused(409, 'not the same work twice', tomas, 'POST', '/promotions', { kind: 'ARTWORK', targetId: moons.id, days: 1 });
  const shown = async (query) => (await call(null, 'GET', `/promotions?${query}`)).map((p) => p.artwork?.slug ?? p.kind);
  ok((await shown('placement=explore')).includes('two-moons') && (await shown('placement=feed')).includes('two-moons'), 'shown in the feed and in explore');
  ok((await shown(`placement=explore&category=${moons.category}`)).includes('two-moons') && !(await shown('placement=explore&category=SCULPTURE')).includes('two-moons'), 'only in its own category');
  ok((await shown('placement=explore&q=two%20moons')).includes('two-moons') && !(await shown('placement=explore&q=zzqqxx')).length, 'only in searches it matches');
  const ad = { company: 'Paper & Co', headline: 'Heavy cotton paper, 20% off', linkUrl: 'https://example.com/paper', days: '7' };
  await refused(400, 'an ad link must be https', tomas, 'POST', '/promotions/ads', form('image', { ...ad, linkUrl: 'javascript:alert(1)' }));
  promos = await call(tomas, 'POST', '/promotions/ads', form('image', ad));
  const adId = promos.find((p) => p.kind === 'AD').id;
  ok(!(await shown('placement=feed')).includes('AD'), 'a company ad waits for review');
  await call(staff, 'POST', `/admin/promotions/${adId}/approve`);
  // Tomas now runs two; the others run one each. Five people share three places.
  for (const who of [jin, mira, dev, sam]) await call(who, 'POST', '/promotions', { kind: 'PROFILE', days: 1 });
  const visits = [];
  for (let i = 0; i < 300; i++) visits.push(await call(null, 'GET', '/promotions?placement=feed'));
  const ofTomas = visits.map((v) => v.filter((p) => p.kind === 'AD' || p.artwork).length);
  ok(visits.some((v) => v.some((p) => p.kind === 'AD')), 'and runs once approved');
  ok(visits.every((v) => v.length === 3) && Math.max(...ofTomas) === 1, 'one person never takes two places');
  const share = ofTomas.filter(Boolean).length / visits.length;
  ok(share > 0.48 && share < 0.72, `running two gives no better chance than one (${Math.round(share * 100)}%, fair is 60%)`);
  await call(staff, 'POST', `/admin/promotions/${adId}/take-down`, { note: 'Broken link' });
  ok(!(await shown('placement=feed')).includes('AD'), 'staff can take it down');

  console.log('Artist plan');
  const at = (ms) => new Date(Date.now() + ms).toISOString();
  await refused(400, 'a free period needs both ends', staff, 'PUT', '/admin/pricing', { freeFrom: at(0) });
  await refused(400, 'and must end after it starts', staff, 'PUT', '/admin/pricing', { freeFrom: at(9000), freeUntil: at(1000) });
  await prices({ freeFrom: at(-1000), freeUntil: at(3_600_000), monthlyCents: 500, artworkDayCents: 100, protectFeeBps: 500, protectFeePayer: 'BUYER', creditsPerApplication: 2 });
  const now = await call(null, 'GET', '/pricing');
  ok(now.isFree && now.monthlyCents === 0 && now.artworkDayCents === 0 && now.protectFeeBps === 0 && now.creditsPerApplication === 0, 'in the free period everything costs 0');
  ok(now.regular.monthlyCents === 500 && now.regular.protectFeeBps === 500 && (await call(staff, 'GET', '/admin/pricing')).monthlyCents === 500, 'the usual prices are kept, to show crossed out');
  const freeQuote = await call(sam, 'POST', '/checkout/quote', { items });
  ok(freeQuote.feeCents === 0 && freeQuote.regularFeeCents > 0, 'no fees at checkout');
  await refused(400, 'no credits are sold while applying is free', mira, 'POST', '/credits/buy', { packId: pack.id, clientId: randomUUID() });
  console.log('Free one by one, and compare prices');
  const NEVER = { freeFrom: null, freeUntil: null };
  await prices({ ...NEVER, artworkDayCents: 3000, compare: { artworkDayCents: 7000, protectFeeBps: 800 } });
  let p = await call(null, 'GET', '/pricing');
  ok(p.artworkDayCents === 3000 && p.compare.artworkDayCents === 7000 && p.compare.jobDayCents === 0, 'a compare price comes along with the real one');
  const lower = await call(sam, 'POST', '/checkout/quote', { items });
  const [part] = lower.sellers;
  ok(part.fees.buyerProtectCents > 0 && part.usualFees.buyerProtectCents > part.fees.buyerProtectCents && lower.totalCents === lower.subtotalCents - lower.discountCents + lower.shippingCents + lower.feeCents, 'checkout charges the real fee and shows the usual one');
  await refused(400, 'a compare price must be higher', staff, 'PUT', '/admin/pricing', { compare: { artworkDayCents: 3000 } });
  await refused(400, 'also when only the price is raised', staff, 'PUT', '/admin/pricing', { artworkDayCents: 7000 });
  await refused(400, 'an unknown price is refused', staff, 'PUT', '/admin/pricing', { free: { somethingElse: true } });
  await prices({ free: { artworkDayCents: true, protectFeeBps: true, creditsPerApplication: true } });
  p = await call(null, 'GET', '/pricing');
  ok(p.artworkDayCents === 0 && p.protectFeeBps === 0 && p.creditsPerApplication === 0 && p.monthlyCents === 500 && !p.isFree, 'only what is switched to free costs nothing');
  ok(p.compare.artworkDayCents === 7000 && p.compare.creditsPerApplication === 2, 'and its price can still be crossed out');
  ok((await call(sam, 'POST', '/checkout/quote', { items })).feeCents === 0, 'the free fee is not charged');
  const set = await call(staff, 'GET', '/admin/pricing');
  ok(set.artworkDayCents === 3000 && set.free.artworkDayCents && !set.free.monthlyCents && set.compare.artworkDayCents === 7000, 'staff see the price they set');
  await Promise.all([prices({ free: { jobDayCents: true } }), prices({ compare: { adDayCents: 900 } })]);
  const both = await call(staff, 'GET', '/admin/pricing');
  ok(both.free.jobDayCents && both.compare.adDayCents === 900 && both.free.artworkDayCents, 'two people saving at once keep each other’s changes');
  await prices({ free: { monthlyCents: true } });
  ok((await call(tomas, 'GET', '/plan')).status === 'FREE', 'the artist plan can be free on its own');
  await refused(400, 'then there is nothing to pay', tomas, 'POST', '/plan/pay');
  await prices({ free: { monthlyCents: false } });
  ok((await call(tomas, 'GET', '/plan')).status === 'BASIC', 'and costs money again when switched back');
  await prices({ free: { creditsPerApplication: false } });
  const packPath = `/admin/credit-packs/${pack.id}`;
  await refused(400, 'a pack’s compare price must be higher too', staff, 'PATCH', packPath, { compareCents: 1 });
  await call(staff, 'PATCH', packPath, { isFree: true });
  const cheap = (await call(mira, 'GET', '/credits')).packs.find((x) => x.id === pack.id);
  ok(cheap.priceCents === 0 && cheap.compareCents === pack.priceCents, 'a pack can be free');
  const had = (await call(mira, 'GET', '/credits')).balance;
  const got = await call(mira, 'POST', '/credits/buy', { packId: pack.id, clientId: randomUUID() });
  ok(got.balance === had + pack.credits && got.entries[0].amountCents === 0, 'and costs nothing');
  await call(staff, 'PATCH', packPath, { isFree: false });
  await prices({ freeFrom: at(-1000), freeUntil: at(3_600_000), artworkDayCents: 100, free: NOT_FREE, compare: NO_COMPARE });

  let plan = await call(tomas, 'GET', '/plan');
  ok(plan.status === 'FREE' && plan.until && plan.monthlyCents === 500, 'the plan is free until the period ends');
  await prices({ freeFrom: at(3_600_000), freeUntil: at(7_200_000) });
  ok(!(await call(null, 'GET', '/pricing')).isFree, 'a period that has not started changes nothing yet');
  await prices({ freeFrom: at(-1000), freeUntil: at(1500) });
  ok((await call(null, 'GET', '/pricing')).isFree, 'running');
  await new Promise((r) => setTimeout(r, 1700));
  ok((await call(null, 'GET', '/pricing')).monthlyCents === 500, 'ends by itself, to the second');
  plan = await call(tomas, 'GET', '/plan');
  ok(plan.status === 'BASIC' && plan.canPay && plan.freeArtworks === 5, 'then the free plan starts at once');
  await prices({ graceDays: 7 });
  plan = await call(tomas, 'GET', '/plan');
  ok(plan.status === 'GRACE' && plan.canPay, 'staff can allow extra days to pay');
  await prices({ graceDays: 0 });
  ok((await call(sam, 'GET', '/artworks/two-moons')).id === moons.id && (await call(sam, 'POST', '/checkout/quote', { items })).totalCents > 0, 'with 5 artworks or fewer all stay visible and for sale');
  await refused(409, 'new commissions are paused', sam, 'POST', '/commissions', { artistUsername: 'jinpark.art', packageId: info.packages[0].id, brief: 'A small heron on a dark blue night.', intendedUse: 'PERSONAL' });
  const work = { title: 'Unpaid heron', category: 'PAINTING', medium: 'Oil', madeHow: 'BY_HAND', humanMadeConfirmed: true };
  const have = plan.artworks;
  const room = 5 - have;
  const extra = await Promise.all(Array.from({ length: room + 2 }, (_, i) => raw(tomas, 'POST', '/artworks', { ...work, title: `${work.title} ${i}` })));
  const made = extra.filter((x) => x.status === 201);
  ok(made.length === room && extra.filter((x) => x.status === 403).length === 2, `room for 5 artworks, also when many are sent at once (${have} + ${made.length})`);
  await refused(403, 'the sixth needs the paid plan', tomas, 'POST', '/artworks', work);
  await refused(400, 'nothing to choose with so few', tomas, 'POST', '/plan/keep', { artworkIds: [moons.id] });
  const pays = await Promise.all([1, 2].map(() => raw(tomas, 'POST', '/plan/pay')));
  plan = await call(tomas, 'GET', '/plan');
  ok(pays.filter((r) => r.status === 200).length === 1 && plan.status === 'ACTIVE' && plan.payments.length === 1, 'paying twice at once pays one month');
  ok((await call(sam, 'GET', '/artworks/two-moons')).id === moons.id, 'still visible after paying');
  const uploaded = await call(tomas, 'POST', '/artworks', work);
  ok(uploaded.id, 'and uploading has no limit');
  const mine = await call(tomas, 'GET', '/me/artworks?limit=50');
  for (const a of mine.data.filter((a) => a.title.startsWith(work.title))) await call(tomas, 'DELETE', `/artworks/${a.id}`);
  await refused(409, 'the next month cannot be paid yet', tomas, 'POST', '/plan/pay');
  plan = await call(tomas, 'POST', '/plan/cancel');
  ok(plan.status === 'ACTIVE' && plan.cancelled, 'cancelled, but active until the month ends');
  ok(!(await call(tomas, 'POST', '/plan/resume')).cancelled, 'and can be resumed');
  const list = await call(staff, 'GET', '/admin/plans?q=jinpark');
  await call(staff, 'POST', `/admin/plans/${list.data[0].id}/grant`, { days: 30 });
  ok((await call(jin, 'GET', '/plan')).status === 'ACTIVE', 'staff can give free days');
  const after = await earned();
  const added = (key) => after[key] - start[key];
  ok(added('plansCents') === 500 && added('creditsCents') === 600 && added('promotionsCents') === 700 && added('protectCents') > 0, `income is counted per source (${JSON.stringify({ start, after })})`);
} finally {
  await prices(FREE);
}
ok((await call(null, 'GET', '/artworks/two-moons')).id === moons.id, 'free again: everything is back');
console.log(`\nPassed ${passed}`);
