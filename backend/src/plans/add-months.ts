/** The same day `months` later; short months use their last day. `day` keeps a 31st from drifting to the 28th. */
export function addMonths(from: Date, months: number, day = from.getUTCDate()): Date {
  const d = new Date(from);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}
