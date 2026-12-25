const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

String timeAgo(DateTime at) {
  final s = DateTime.now().difference(at).inSeconds;
  if (s < 60) return 'just now';
  final m = (s / 60).round();
  if (m < 60) return '${m}m';
  final h = (m / 60).round();
  if (h < 24) return '${h}h';
  final days = (h / 24).round();
  if (days < 30) return '${days}d';
  return '${at.day} ${_months[at.month - 1]} ${at.year}';
}

/// "Dec 25, 2026".
String dateText(DateTime? at) => at == null ? '—' : '${_months[at.month - 1]} ${at.day}, ${at.year}';

/// 1200 → "1.2k".
String compact(int n) {
  if (n < 1000) return '$n';
  final text = (n / 1000).toStringAsFixed(n >= 10000 ? 0 : 1);
  return '${text.endsWith('.0') ? text.substring(0, text.length - 2) : text}k';
}

/// 1200 → "1,200".
String grouped(int n) => n.toString().replaceAllMapped(RegExp(r'\B(?=(\d{3})+$)'), (_) => ',');

String count(int n, String one) => '${grouped(n)} $one${n == 1 ? '' : 's'}';

String firstName(String name) => name.split(' ').first;

/// "Ana Beltrán" → "Ana B."
String shortName(String name) {
  final parts = name.split(' ');
  return parts.length > 1 && parts[1].isNotEmpty ? '${parts[0]} ${parts[1][0]}.' : parts[0];
}

String initials(String name) {
  final letters = name.split(RegExp(r'\s+')).where((p) => p.isNotEmpty).take(2).map((p) => p[0].toUpperCase()).join();
  return letters.isEmpty ? '?' : letters;
}

const categoryLabel = {
  'PAINTING': 'Painting',
  'ILLUSTRATION': 'Illustration',
  'PIXEL_ART': 'Pixel art',
  'PRINTMAKING': 'Printmaking',
  'DRAWING': 'Drawing',
  'PHOTOGRAPHY': 'Photography',
  'SCULPTURE': 'Sculpture',
  'OTHER': 'Other',
};

const licenceLabel = {
  'PERSONAL': 'Personal use only',
  'COMMERCIAL_ON_REQUEST': "Personal use. Commercial use needs the artist's OK.",
  'COMMERCIAL': 'Personal and commercial use',
};
