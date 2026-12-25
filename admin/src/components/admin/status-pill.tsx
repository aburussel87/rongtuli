import { humanize, tone } from '@/lib/format';

export const StatusPill = ({ status, label }: { status: string; label?: string }) => <span className={`pill ${tone(status)}`}>{label ?? humanize(status)}</span>;
