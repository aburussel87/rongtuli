'use client';
import { useEffect, useRef, useState } from 'react';

const HOLD_MS = 450;
const SWIPE_TO_REPLY = 56;

/**
 * Touch on a message, like Messenger: press and hold opens its options, a swipe to the right replies.
 * A right-click opens the options too. Moving the finger cancels the hold, so scrolling still works.
 */
export function useMessageTouch({ enabled, onHold, onSwipe }: { enabled: boolean; onHold: () => void; onSwipe: () => void }) {
  const press = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const swipe = useRef<{ x: number; y: number; on: boolean } | null>(null);
  const opened = useRef(false);
  const [dx, setDx] = useState(0);
  const cancel = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  useEffect(() => cancel, []);
  const open = () => {
    cancel();
    if (!enabled) return;
    opened.current = true;
    onHold();
  };

  const row = {
    onTouchStart: (e: React.TouchEvent) => {
      if (enabled) swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, on: false };
    },
    onTouchMove: (e: React.TouchEvent) => {
      const s = swipe.current;
      if (!s) return;
      const x = e.touches[0].clientX - s.x;
      if (s.on) return setDx(Math.max(0, Math.min(72, x)));
      if (Math.abs(e.touches[0].clientY - s.y) > 10 || x < -10) swipe.current = null;
      else if (x > 12) s.on = true;
    },
    onTouchEnd: () => {
      if (dx >= SWIPE_TO_REPLY) onSwipe();
      swipe.current = null;
      setDx(0);
    },
    onTouchCancel: () => {
      swipe.current = null;
      setDx(0);
    },
  };
  const bubble = {
    onPointerDown: (e: React.PointerEvent) => {
      opened.current = false;
      // A mouse has the right button for this; holding the left one selects text.
      if (enabled && e.pointerType !== 'mouse') press.current = { timer: setTimeout(open, HOLD_MS), x: e.clientX, y: e.clientY };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const p = press.current;
      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu: (e: React.MouseEvent) => {
      if (!enabled) return;
      e.preventDefault();
      // Android sends this in the middle of a hold, which opens the options by itself.
      if (!opened.current) open();
    },
    // The press that opened the options shouldn't also open a photo, file or link.
    onClickCapture: (e: React.MouseEvent) => {
      if (!opened.current) return;
      opened.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
  return { row, bubble, dx, ready: Math.min(1, dx / SWIPE_TO_REPLY) };
}
