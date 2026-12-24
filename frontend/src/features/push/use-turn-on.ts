'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { enablePush } from '@/lib/push';
import { useToast } from '@/lib/toast';
import { setDeviceState } from './device-state';

/** Turn on from a click: asks the browser, then registers this device. Shares the result everywhere. */
export function useTurnOn(onBlocked?: () => void) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: enablePush,
    onSuccess: (next) => {
      setDeviceState(next);
      if (next === 'on') toast('Notifications are on for this device', { tone: 'good' });
      if (next === 'blocked') onBlocked?.();
      void qc.invalidateQueries({ queryKey: ['push-settings'] });
    },
  });
}
