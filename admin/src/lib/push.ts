'use client';
import { api, post } from './api';
import { FIREBASE_CONFIG, FIREBASE_VAPID_KEY, PUSH_CONFIGURED } from './push-config';

const TOKEN_KEY = 'tulio.admin.pushToken';

export type PushState =
  | 'off' // not set up on the server side of the site
  | 'unsupported' // this browser can't (e.g. iPhone Safari outside the Home Screen app)
  | 'blocked' // the person said no; only browser settings can undo it
  | 'ask' // can ask
  | 'on'; // this browser gets notifications

/** Where push stands on this browser. */
export async function pushState(): Promise<PushState> {
  if (!PUSH_CONFIGURED) return 'off';
  // iPhone/iPad allow push only in the Home Screen app, whatever a browser tab appears to support.
  if (isIosBrowserTab()) return 'unsupported';
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported';
  const { isSupported } = await import('firebase/messaging');
  if (!(await isSupported().catch(() => false))) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  if (Notification.permission === 'granted' && localStorage.getItem(TOKEN_KEY)) return 'on';
  return 'ask';
}

/** iPhone or iPad (iPadOS reports itself as a Mac, so touch support tells them apart). */
export function isIosDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** Opened from the Home Screen icon (full screen, no browser bar). */
export function isHomeScreenApp(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** iPhone/iPad in Safari or Chrome: push only works once Tulio is added to the Home Screen. */
export function isIosBrowserTab(): boolean {
  return isIosDevice() && !isHomeScreenApp();
}

async function currentToken(): Promise<string> {
  const [{ initializeApp, getApps }, { getMessaging, getToken }] = await Promise.all([import('firebase/app'), import('firebase/messaging')]);
  const app = getApps()[0] ?? initializeApp(FIREBASE_CONFIG);
  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  return getToken(getMessaging(app), { vapidKey: FIREBASE_VAPID_KEY, serviceWorkerRegistration: registration });
}

/** Ask for permission (must run from a click) and register this browser. */
export async function enablePush(): Promise<PushState> {
  const state = await pushState();
  if (state === 'off' || state === 'unsupported' || state === 'blocked') return state;
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'ask';
  const token = await currentToken();
  await post('/push/devices', { token });
  localStorage.setItem(TOKEN_KEY, token);
  return 'on';
}

/** Stop notifications on this browser. */
export async function disablePush(): Promise<void> {
  const token = localStorage.getItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  if (!token) return;
  await api('/push/devices', { method: 'DELETE', body: { token } }).catch(() => undefined);
  const [{ getApps }, { getMessaging, deleteToken }] = await Promise.all([import('firebase/app'), import('firebase/messaging')]);
  const app = getApps()[0];
  if (app) await deleteToken(getMessaging(app)).catch(() => undefined);
}

/**
 * After sign-in: if this browser already allowed notifications, re-register quietly (tokens
 * change from time to time, and another member may have used this browser before).
 */
export async function syncPush(): Promise<void> {
  if (!PUSH_CONFIGURED || typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return;
  if (!localStorage.getItem(TOKEN_KEY)) return; // they turned it off here
  try {
    const token = await currentToken();
    await post('/push/devices', { token });
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Best effort; the Settings page shows the real state.
  }
}

/** Before signing out: this browser should stop getting the member's notifications. Keeps the choice for next sign-in. */
export async function forgetPushDevice(): Promise<void> {
  const token = typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY);
  if (token) await api('/push/devices', { method: 'DELETE', body: { token } }).catch(() => undefined);
}
