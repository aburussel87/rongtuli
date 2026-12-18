// Live-update (Socket.IO) checks against a running API, using seeded demo members.
// Usage: npm run test:ws   (API_ORIGIN overrides http://localhost:4000, PANEL_ORIGIN the allowed origin)
import { io } from 'socket.io-client';
import { demoLogin } from './demo-login.mjs';

const ORIGIN = process.env.API_ORIGIN ?? 'http://localhost:4000';
const PANEL = process.env.PANEL_ORIGIN ?? 'http://localhost:3000';
const API = `${ORIGIN}/api`;
let passed = 0;
const ok = (cond, msg) => {
  if (!cond) {
    console.error(`  ✖ ${msg}`);
    process.exit(1);
  }
  passed++;
  console.log(`  ✔ ${msg}`);
};

async function call(token, method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}
const login = (u) => demoLogin(API, u);

/** Resolves 'connected' or 'refused' (with the reason) within 3 s. */
function tryConnect(ticket, origin = PANEL) {
  return new Promise((resolve) => {
    const socket = io(ORIGIN, {
      transports: ['websocket'],
      auth: ticket === undefined ? {} : { ticket },
      extraHeaders: { Origin: origin },
      reconnection: false,
    });
    const done = (result) => {
      clearTimeout(timer);
      resolve({ result, socket });
    };
    const timer = setTimeout(() => done('timeout'), 3000);
    socket.on('unauthorized', () => done('refused'));
    socket.on('connect_error', () => done('refused'));
    socket.on('disconnect', () => done('refused'));
    socket.on('connect', () => setTimeout(() => socket.connected && done('connected'), 400));
  });
}

const sam = await login('sam.buyer');
const lena = await login('lena.sorensen');
const ana = await login('ana.beltran');

console.log('Tickets');
ok((await call('', 'POST', '/auth/ws-ticket')).status === 401, 'a ticket needs a session');
const samTicket = (await call(sam, 'POST', '/auth/ws-ticket')).data.ticket;
ok(typeof samTicket === 'string', 'signed-in member gets a ticket');

const refusals = [
  ['garbage ticket', 'not-a-jwt'],
  ['session token used as a ticket', sam],
  ['no ticket', undefined],
];
for (const [label, ticket] of refusals) {
  const { result, socket } = await tryConnect(ticket);
  ok(result === 'refused', `${label} is refused`);
  socket.close();
}

console.log('Origin');
{
  const { result, socket } = await tryConnect(samTicket, 'https://evil.example');
  ok(result === 'refused', 'foreign Origin is refused');
  socket.close();
}
const fresh = async (token) => (await call(token, 'POST', '/auth/ws-ticket')).data.ticket;
const { result: samResult, socket: samSocket } = await tryConnect(await fresh(sam));
ok(samResult === 'connected', 'panel Origin is accepted');

console.log('Events');
const { socket: lenaSocket } = await tryConnect(await fresh(lena));
const { socket: anaSocket } = await tryConnect(await fresh(ana));
const seen = { sam: [], lena: [], ana: [] };
samSocket.on('notice', (n) => seen.sam.push(n));
lenaSocket.on('notice', (n) => seen.lena.push(n));
anaSocket.on('notice', (n) => seen.ana.push(n));
const changed = [];
lenaSocket.on('changed', (e) => changed.push(e));

// Sam follows Lena (unfollow first so the follow is new and triggers a notice).
await call(sam, 'DELETE', '/artists/lena.sorensen/follow');
await call(sam, 'POST', '/artists/lena.sorensen/follow');
await new Promise((r) => setTimeout(r, 800));
ok(seen.lena.some((n) => /started following/.test(n.text)), 'notice reaches the person concerned');
ok(!seen.sam.some((n) => /started following/.test(n.text)), 'the actor is not notified');
ok(!seen.ana.some((n) => /started following/.test(n.text)), 'bystanders are not notified');
ok(changed.some((e) => e.topic === 'notifications' && Object.keys(e).length === 1), '`changed` carries only a topic');

console.log('Chat: typing, read receipts, presence');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const conv = (await call(sam, 'POST', '/conversations/with/lena.sorensen')).data;
ok(typeof conv?.id === 'string', 'Sam has a conversation with Lena');
const typingLena = [];
const typingAna = [];
const readSam = [];
const presenceSam = [];
const messagesLena = [];
const messagesAna = [];
lenaSocket.on('message', (m) => messagesLena.push(m));
anaSocket.on('message', (m) => messagesAna.push(m));
lenaSocket.on('typing', (t) => typingLena.push(t));
anaSocket.on('typing', (t) => typingAna.push(t));
samSocket.on('read', (r) => readSam.push(r));
samSocket.on('presence', (p) => presenceSam.push(p));

samSocket.emit('typing', { conversationId: conv.id, typing: true });
await wait(600);
ok(typingLena.some((t) => t.conversationId === conv.id && t.typing === true && Object.keys(t).length === 3), 'Lena sees Sam typing (ids and a flag only)');
ok(typingAna.length === 0, 'a bystander does not see typing');
anaSocket.emit('typing', { conversationId: conv.id, typing: true });
await wait(600);
ok(!typingLena.some((t) => t.userId !== typingLena[0]?.userId), "someone outside the conversation can't send typing into it");
samSocket.emit('typing', { conversationId: conv.id, typing: false });
await wait(400);
ok(typingLena.at(-1)?.typing === false, 'stopping typing reaches Lena');

const thread = (await call(sam, 'GET', `/conversations/${conv.id}`)).data;
const lenaInThread = thread.participants.find((p) => p.username === 'lena.sorensen');
ok(lenaInThread && lenaInThread.online === true && 'lastReadAt' in lenaInThread, 'thread shows Lena online with her read position');
const lenaId = lenaInThread?.id;
const byLena = () => readSam.filter((r) => r.userId === lenaId);
const sent = (await call(sam, 'POST', `/conversations/${conv.id}/messages`, { body: 'Read receipt check' })).data;
await wait(500);
ok(
  messagesLena.some((m) => m.conversationId === conv.id && m.message?.id === sent?.id && m.message?.body === 'Read receipt check'),
  'Lena gets the new message itself over the socket (no refetch needed)',
);
ok(messagesAna.length === 0, "a bystander doesn't get the message");
await call(lena, 'GET', `/conversations/${conv.id}?markRead=false`);
await wait(500);
ok(byLena().length === 0, 'a background tab does not send "Seen"');
await call(lena, 'GET', `/conversations/${conv.id}`);
await wait(500);
ok(byLena().some((r) => r.conversationId === conv.id && typeof r.at === 'string'), 'Sam gets a read receipt when Lena opens the thread');

const before = byLena().length;
await call(sam, 'POST', `/conversations/${conv.id}/messages`, { body: 'Pushed while open' });
await wait(300);
const marked = await call(lena, 'POST', `/conversations/${conv.id}/read`);
await wait(500);
ok(marked.status === 200 && byLena().length === before + 1, 'marking a pushed message read sends Sam "Seen"');
await call(lena, 'POST', `/conversations/${conv.id}/read`);
await wait(400);
ok(byLena().length === before + 1, 'marking read again is a no-op (no duplicate receipt)');
const anaRead = await call(ana, 'POST', `/conversations/${conv.id}/read`);
ok(anaRead.status === 404, "someone outside the conversation can't mark it read");

lenaSocket.close();
await wait(9500);
ok(presenceSam.some((p) => p.online === false && typeof p.lastSeenAt === 'string'), 'Sam sees Lena go offline (after the grace period)');

for (const s of [samSocket, anaSocket]) s.close();
console.log(`\nPassed ${passed}`);
process.exit(0);
