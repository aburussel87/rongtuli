// Signs in a seeded demo member with an email code and returns the session token, for the test
// scripts. Needs OTP_FIXED_CODE on the API (default 12345); set OTP_CODE here if it differs.
export const DEMO_EMAIL = {
  miraokafor: 'mira@example.com',
  tomasdraws: 'tomas@example.com',
  'jinpark.art': 'jin@example.com',
  'lena.sorensen': 'lena@example.com',
  devkapoor: 'dev@example.com',
  'ana.beltran': 'ana@example.com',
  'sam.buyer': 'sam@example.com',
};

const CODE = process.env.OTP_CODE ?? '12345';
const COOKIE = process.env.AUTH_COOKIE_NAME ?? 'rt_session';

export async function demoLogin(api, username) {
  const email = DEMO_EMAIL[username];
  if (!email) throw new Error(`No demo email for @${username}`);
  const headers = { 'Content-Type': 'application/json' };
  const sent = await fetch(`${api}/auth/email-code`, { method: 'POST', headers, body: JSON.stringify({ email }) });
  if (!sent.ok) throw new Error(`email-code for ${email} → ${sent.status} ${await sent.text()}`);
  const res = await fetch(`${api}/auth/email-code/verify`, { method: 'POST', headers, body: JSON.stringify({ email, code: CODE }) });
  if (!res.ok) throw new Error(`verify for ${email} → ${res.status} ${await res.text()}`);
  const cookie = res.headers.getSetCookie().find((c) => c.startsWith(`${COOKIE}=`));
  if (!cookie) throw new Error('No session cookie in the sign-in response');
  return cookie.slice(COOKIE.length + 1).split(';')[0];
}
