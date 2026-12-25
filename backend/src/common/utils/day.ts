/** "Jan 4, 2027", as it is in Bangladesh at that moment. */
export const dayText = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Dhaka' });
