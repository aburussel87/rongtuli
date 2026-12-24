import type { Socket } from 'socket.io-client';

/** No mouse, keys, scrolling or touch for this long means away, even with the tab on screen. */
const IDLE_AFTER_MS = 5 * 60_000;
const INPUTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'];

/**
 * Tells the server whether this tab is really in use (on screen, and used in the last few minutes),
 * so "Active now" is honest. Call it for each new connection; returns how to stop.
 */
export function reportActivity(socket: Socket): () => void {
  let lastInput = Date.now();
  // The server takes a new connection to be active.
  let reported = true;
  const visible = () => document.visibilityState === 'visible';
  const report = () => {
    const active = visible() && Date.now() - lastInput < IDLE_AFTER_MS;
    if (active === reported) return;
    reported = active;
    // Away since the last input if it went idle, or since just now if the tab was hidden.
    socket.emit('presence', active ? { active } : { active, since: visible() ? lastInput : Date.now() });
  };
  const used = () => {
    lastInput = Date.now();
    if (!reported) report();
  };
  const onVisibility = () => {
    if (visible()) lastInput = Date.now();
    report();
  };
  INPUTS.forEach((e) => window.addEventListener(e, used, { passive: true, capture: true }));
  window.addEventListener('focus', used);
  document.addEventListener('visibilitychange', onVisibility);
  // Notices going idle: no event says that nothing happened.
  const timer = setInterval(report, 30_000);
  report();
  return () => {
    INPUTS.forEach((e) => window.removeEventListener(e, used, { capture: true }));
    window.removeEventListener('focus', used);
    document.removeEventListener('visibilitychange', onVisibility);
    clearInterval(timer);
  };
}
