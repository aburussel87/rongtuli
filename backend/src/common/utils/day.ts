/** "Jan 4, 2027", as it is in Bangladesh at that moment. */
export const dayText = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Dhaka' });

const DAY = 86_400_000;
/** Days without a time are kept as midnight UTC. */
export const startOfToday = () => new Date(new Date().toISOString().slice(0, 10));
export const addDays = (d: Date, days: number) => new Date(d.getTime() + days * DAY);
