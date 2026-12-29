/** Bangla digits count as digits. */
const plainDigits = (s: string) => s.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));

const PATTERNS = [
  // Phone, wallet or bank account number.
  /(?:\d[\s().-]?){10,}/,
  /[\w.+-]+@[\w-]+\.[a-z]{2,}/i,
  /\b(whats\s?app|telegram|viber|imo|wechat|signal app|messenger)\b/i,
  /\b(bkash|b-kash|nagad|paypal|venmo|cash\s?app|payoneer|western union|bank (transfer|account)|pay (me )?(directly|outside))\b/i,
  // Links that lead somewhere else, and shortened chat links.
  /(https?:\/\/|www\.)(?!([\w-]+\.)*tulio\.bd(?!\.?[\w-]|@))/i,
  /\b(facebook\.com|fb\.com|instagram\.com|t\.me|wa\.me|m\.me)\b/i,
  /\b(outside|off) (of )?tulio\b/i,
  // bKash, Nagad, Rocket, WhatsApp, Telegram, bank. The letter য় can be typed in two ways.
  /বিকাশ|নগদ|রকেট|হো(?:\u09df|\u09af\u09bc)াটসঅ্যাপ|টেলিগ্রাম|ব্যাংক/,
];

/** Does this text look like moving the deal, or the payment, away from Tulio? Only used to warn. */
export const looksOffPlatform = (text: string) => {
  const t = plainDigits(text);
  return PATTERNS.some((p) => p.test(t));
};
