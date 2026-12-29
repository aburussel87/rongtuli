/** Days without a time, as "2027-01-08". */
export const today = () => new Date().toISOString().slice(0, 10);
export const inDays = (n: number, from = today()) => new Date(Date.parse(from.slice(0, 10)) + n * 86_400_000).toISOString().slice(0, 10);
export const daysTo = (day: string, from = today()) => Math.round((Date.parse(day.slice(0, 10)) - Date.parse(from.slice(0, 10))) / 86_400_000);
