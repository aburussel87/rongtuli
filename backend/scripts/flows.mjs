// End-to-end business flows against a running API, using seeded demo members.
// Buys a print, ships and confirms it, then runs a commission from request to released payment.
// Usage: node scripts/flows.mjs   (API env var overrides http://localhost:4000/api)
import sharp from 'sharp';
import { demoLogin } from './demo-login.mjs';

const API = process.env.API ?? 'http://localhost:4000/api';
let passed = 0;
const ok = (cond, msg) => {
  if (!cond) throw new Error(`✖ ${msg}`);
  passed++;
  console.log(`  ✔ ${msg}`);
};

async function call(token, method, path, body) {
  const isForm = body instanceof FormData;
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : await res.arrayBuffer();
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(data)}`);
  return data;
}
const login = (u) => demoLogin(API, u);

const picture = await sharp({ create: { width: 900, height: 700, channels: 3, background: '#4a3aff' } }).webp().toBuffer();
function imageForm(field) {
  const fd = new FormData();
  fd.append(field, new Blob([picture], { type: 'image/webp' }), 'art.webp');
  return fd;
}

const buyer = await login('sam.buyer');
const mira = await login('miraokafor');
const jin = await login('jinpark.art');

console.log('Shop');
const art = await call(buyer, 'GET', '/artworks/two-moons');
const listing = art.listings[0];
const quote = await call(buyer, 'POST', '/checkout/quote', { items: [{ listingId: listing.id, quantity: 2 }], discountCode: 'WELCOME10' });
ok(quote.discountCents === Math.round(listing.priceCents * 2 * 0.1), 'discount code applies 10%');
const checkout = await call(buyer, 'POST', '/checkout', {
  items: [{ listingId: listing.id, quantity: 2 }],
  discountCode: 'WELCOME10',
  contactEmail: 'sam@example.com',
  shipping: { name: 'Sam Carter', street: '1 Example Street', city: 'Manchester', postcode: 'M1 1AA', country: 'United Kingdom' },
});
ok(checkout.orders.length === 1 && checkout.totalCents === quote.totalCents, 'checkout creates one order at the quoted total');
const orderId = checkout.orders[0].id;
const tomas = await login('tomasdraws');
await call(tomas, 'POST', `/orders/${orderId}/ship`, { carrier: 'Royal Mail', trackingNumber: 'RM123456789GB' });
let order = await call(buyer, 'GET', `/orders/${orderId}`);
ok(order.status === 'SHIPPED' && order.platformFeeCents === undefined, 'seller ships; buyer never sees the fee');
let sellerView = await call(tomas, 'POST', `/orders/${orderId}/delivered`);
ok(sellerView.status === 'DELIVERED' && sellerView.payouts.length === 0, 'seller marks it delivered; the payment is still held');
order = await call(buyer, 'POST', `/orders/${orderId}/confirm`);
ok(order.status === 'COMPLETED' && order.canReview, 'buyer confirms and can review');
sellerView = await call(tomas, 'GET', `/orders/${orderId}`);
ok(sellerView.payouts.length === 1 && sellerView.payouts[0].amountCents === sellerView.payoutCents, 'both confirmed: the payment is released');
await call(buyer, 'POST', `/orders/${orderId}/review`, { rating: 5, body: 'Lovely print, well packed.' });

console.log('Digital download');
const heron = await call(buyer, 'GET', '/artworks/night-heron');
const digital = heron.listings.find((l) => l.type === 'DIGITAL');
const before = await fetch(`${API}/artworks/${heron.id}/download`, { headers: { Authorization: `Bearer ${buyer}` } });
if (before.status === 403) {
  await call(buyer, 'POST', '/checkout', { items: [{ listingId: digital.id, quantity: 1 }], contactEmail: 'sam@example.com' });
}
const file = await call(buyer, 'GET', `/artworks/${heron.id}/download`);
ok(file.byteLength > 1000, 'full-size file released after purchase');

console.log('Commission');
let c = await call(buyer, 'POST', '/commissions', {
  artistUsername: 'jinpark.art',
  packageId: (await call(buyer, 'GET', '/artists/jinpark.art/commission-info')).packages[0].id,
  subject: 'Flow test',
  brief: 'A small heron on a dark blue night, for my phone lock screen.',
  intendedUse: 'PERSONAL',
});
ok(c.status === 'REQUESTED' && c.role === 'buyer', 'request sent');
c = await call(buyer, 'POST', `/commissions/${c.id}/references`, imageForm('images'));
ok(c.assets.some((a) => a.kind === 'REFERENCE'), 'reference image uploaded');
const due = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
c = await call(jin, 'POST', `/commissions/${c.id}/quote`, { quoteCents: 5000, dueDate: due, note: 'Happy to!' });
ok(c.status === 'QUOTED' && c.owedCents === 5000, 'artist quotes; the full price is due');
c = await call(buyer, 'POST', `/commissions/${c.id}/accept`);
ok(c.status === 'IN_PROGRESS' && c.paidCents === 5000 && c.owedCents === 0, 'buyer accepts and pays in full');
c = await call(jin, 'POST', `/commissions/${c.id}/sketch`, imageForm('file'));
ok(c.status === 'SKETCH_REVIEW', 'artist uploads the sketch');
c = await call(buyer, 'POST', `/commissions/${c.id}/request-changes`, { note: 'Could the heron face left?' });
ok(c.status === 'IN_PROGRESS' && c.changeRoundsUsed === 1, 'buyer asks for changes (round 1 of 2)');
c = await call(jin, 'POST', `/commissions/${c.id}/sketch`, imageForm('file'));
c = await call(buyer, 'POST', `/commissions/${c.id}/approve-sketch`);
ok(c.status === 'COLOUR_PASS', 'sketch approved');
await call(jin, 'POST', `/commissions/${c.id}/preview`, imageForm('file'));
c = await call(buyer, 'GET', `/commissions/${c.id}`);
ok(c.status === 'FINAL_PREVIEW' && !c.assets.some((a) => a.kind === 'FINAL'), 'buyer sees the preview, full file withheld');
const preview = c.assets.find((a) => a.kind === 'PREVIEW');
const img = await call(buyer, 'GET', preview.url.replace('/api', ''));
ok(img.byteLength > 1000, 'buyer can view the watermarked preview');
c = await call(buyer, 'POST', `/commissions/${c.id}/confirm`);
ok(c.status === 'COMPLETED' && c.assets.some((a) => a.kind === 'FINAL'), 'buyer confirms; final file released');
const thread = await call(buyer, 'GET', `/conversations/${c.conversationId}`);
ok(thread.messages.filter((m) => m.isSystem).length >= 6, 'every step is narrated in the thread');
const outsider = await fetch(`${API}/commissions/${c.id}`, { headers: { Authorization: `Bearer ${mira}` } });
ok(outsider.status === 404, 'outsiders cannot see the commission');

console.log(`\nPassed ${passed}`);
