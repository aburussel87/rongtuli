'use client';
import { useSyncExternalStore } from 'react';
import { api, post } from './api';
import { FIREBASE_CONFIG, FIREBASE_VAPID_KEY, PUSH_CONFIGURED } from './push-config';

const TOKEN_KEY = 'tulio.admin.pushToken';

/**
 * Notifications on this device. One shared state for every control (header button, settings), so
 * turning them on in one place updates the others.
 */
export type PushState =
  | 'hidden' // not set up, not worked out yet, or this browser can't: show nothing
  | 'ios-tab' // iPhone/iPad browser tab: only the Home Screen app can, so show how
  | 'off' // can be turned on with a tap
  | 'blocked' // the person said no: explain how to allow it again
  | 'on';

let state: PushState = 'hidden';
const listeners = new Set<() => void>();
function set(next: PushState) {
  if (state === next) return;
  state = next;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const usePush = (): PushState => useSyncExternalStore(subscribe, () => state, () => 'hidden');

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

async function registerDevice(): Promise<void> {
  const token = await currentToken();
  await post('/push/devices', { token });
  localStorage.setItem(TOKEN_KEY, token);
}

async function browserCanPush(): Promise<boolean> {
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return false;
  const { isSupported } = await import('firebase/messaging');
  return isSupported().catch(() => false);
}

/**
 * After sign-in: works out what this device can do. If notifications are on here, registers it again
 * quietly, for whoever is signed in now. Never asks: browsers punish questions that don't come from a tap.
 */
export async function initPush(): Promise<void> {
  if (!PUSH_CONFIGURED) return;
  if (isIosBrowserTab()) return set('ios-tab');
  if (!(await browserCanPush())) return set('hidden');
  if (Notification.permission === 'denied') return set('blocked');
  // Allowed but without a saved token: they turned it off here.
  if (Notification.permission !== 'granted' || !localStorage.getItem(TOKEN_KEY)) return set('off');
  set('on');
  await registerDevice().catch(() => set('off'));
}

/**
 * Turn on. Call straight from a tap: the browser's question must be the first thing that happens,
 * before anything is awaited, or Safari refuses without asking.
 */
export async function enablePush(): Promise<PushState> {
  await Notification.requestPermission();
  // Read back rather than trusting the answer: closing the question isn't the same as blocking.
  if (Notification.permission === 'granted') {
    await registerDevice();
    set('on');
  } else {
    set(Notification.permission === 'denied' ? 'blocked' : 'off');
  }
  return state;
}

/** Turn off on this device only. */
export async function disablePush(): Promise<void> {
  const token = localStorage.getItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  set('off');
  if (!token) return;
  await api('/push/devices', { method: 'DELETE', body: { token } }).catch(() => undefined);
  const [{ getApps }, { getMessaging, deleteToken }] = await Promise.all([import('firebase/app'), import('firebase/messaging')]);
  const app = getApps()[0];
  if (app) await deleteToken(getMessaging(app)).catch(() => undefined);
}

/** Before signing out: this browser should stop getting the member's notifications. Keeps the choice for next sign-in. */
export async function forgetPushDevice(): Promise<void> {
  const token = typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY);
  if (token) await api('/push/devices', { method: 'DELETE', body: { token } }).catch(() => undefined);
}
