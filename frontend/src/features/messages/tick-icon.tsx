import { Alert, Check, CheckCheck, Clock } from '@/components/icons';
import type { Tick } from '@/lib/chat-message';

/** Clock while sending, ✓ sent, ✓✓ delivered, coloured ✓✓ seen. `seen` is the colour for the last one. */
export function TickIcon({ tick, seen }: { tick: Tick; seen: string }) {
  const p = { size: 14, strokeWidth: 2.2, 'aria-hidden': undefined, role: 'img' };
  if (tick === 'pending') return <Clock {...p} className="shrink-0" aria-label="Sending" />;
  if (tick === 'failed') return <Alert {...p} className="shrink-0" aria-label="Not sent" />;
  if (tick === 'sent') return <Check {...p} className="shrink-0" aria-label="Sent" />;
  if (tick === 'delivered') return <CheckCheck {...p} className="shrink-0" aria-label="Delivered" />;
  return <CheckCheck {...p} className={`shrink-0 ${seen}`} aria-label="Seen" />;
}
