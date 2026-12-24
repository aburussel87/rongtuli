'use client';
import { useCallback, useEffect, useRef } from 'react';
import { useSocket } from '@/lib/live';

/** How often to repeat "still typing" while the person keeps typing. */
const TYPING_REPEAT_MS = 2_500;
/** Stop saying "typing" after this long without a keystroke. */
const TYPING_IDLE_MS = 4_000;

/** Tells the other people in the conversation when I'm typing, and when I stop. */
export function useTypingSignal(id: string) {
  const socket = useSocket();
  const typingSent = useRef(0);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopTyping = useCallback(() => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = null;
    if (typingSent.current) socket?.emit('typing', { conversationId: id, typing: false });
    typingSent.current = 0;
  }, [socket, id]);
  const noteTyping = (text: string) => {
    if (!socket) return;
    if (!text.trim()) return stopTyping();
    const now = Date.now();
    if (now - typingSent.current > TYPING_REPEAT_MS) {
      socket.emit('typing', { conversationId: id, typing: true });
      typingSent.current = now;
    }
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(stopTyping, TYPING_IDLE_MS);
  };
  useEffect(() => stopTyping, [stopTyping]);

  return { noteTyping, stopTyping };
}
