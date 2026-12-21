import { FIREBASE_CONFIG, FIREBASE_SW_VERSION, PUSH_CONFIGURED } from '@/lib/push-config';

// The background script that receives staff push notifications while the admin panel is closed. It is served
// from the site root so it may handle the whole site, and built from env so the config lives in one place.
export const dynamic = 'force-static';

export function GET() {
  const body = PUSH_CONFIGURED
    ? `importScripts('https://www.gstatic.com/firebasejs/${FIREBASE_SW_VERSION}/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/${FIREBASE_SW_VERSION}/firebase-messaging-compat.js');
firebase.initializeApp(${JSON.stringify(FIREBASE_CONFIG)});
// Showing the notification and opening its link on tap are handled by Firebase. It stays quiet
// while a Tulio tab is visible, because the page shows its own pop-up.
firebase.messaging();
`
    : '// Push notifications are not configured.\n';
  return new Response(body, {
    headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/' },
  });
}
