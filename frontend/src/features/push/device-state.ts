'use client';
import { useEffect, useState } from 'react';
import { pushState, type PushState } from '@/lib/push';

/** This browser's push state, shared by the header button, Settings and the Messages prompt. */
let deviceState: PushState | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<(s: PushState | null) => void>();

export function setDeviceState(s: PushState) {
  deviceState = s;
  listeners.forEach((l) => l(s));
}

export function useDeviceState() {
  const [state, setState] = useState<PushState | null>(deviceState);
  useEffect(() => {
    listeners.add(setState);
    if (deviceState === null && !loading) loading = pushState().then(setDeviceState);
    else setState(deviceState);
    return () => void listeners.delete(setState);
  }, []);
  return state;
}
