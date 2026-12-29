/// Bangla digits count as digits.
String _plainDigits(String s) => s.replaceAllMapped(RegExp('[০-৯]'), (m) => '${m[0]!.codeUnitAt(0) - 0x09e6}');

final _patterns = [
  // Phone, wallet or bank account number.
  RegExp(r'(?:\d[\s().-]?){10,}'),
  RegExp(r'[\w.+-]+@[\w-]+\.[a-z]{2,}', caseSensitive: false),
  RegExp(r'\b(whats\s?app|telegram|viber|imo|wechat|signal app|messenger)\b', caseSensitive: false),
  RegExp(r'\b(bkash|b-kash|nagad|paypal|venmo|cash\s?app|payoneer|western union|bank (transfer|account)|pay (me )?(directly|outside))\b', caseSensitive: false),
  // Links that lead somewhere else, and shortened chat links.
  RegExp(r'(https?://|www\.)(?!([\w-]+\.)*tulio\.bd(?!\.?[\w-]|@))', caseSensitive: false),
  RegExp(r'\b(facebook\.com|fb\.com|instagram\.com|t\.me|wa\.me|m\.me)\b', caseSensitive: false),
  RegExp(r'\b(outside|off) (of )?tulio\b', caseSensitive: false),
  // bKash, Nagad, Rocket, WhatsApp, Telegram, bank. The letter য় can be typed in two ways.
  RegExp('বিকাশ|নগদ|রকেট|হো(?:\u09df|\u09af\u09bc)াটসঅ্যাপ|টেলিগ্রাম|ব্যাংক'),
];

/// Does this text look like moving the deal, or the payment, away from Tulio? Only used to warn. The same
/// rules as lib/off-platform.ts on the website.
bool looksOffPlatform(String text) {
  final t = _plainDigits(text);
  return _patterns.any((p) => p.hasMatch(t));
}
