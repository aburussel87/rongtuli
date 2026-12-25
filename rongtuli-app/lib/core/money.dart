/// Amounts are whole paisa everywhere (100 = ৳1); fields called "…Cents" hold paisa.
const taka = '৳';

/// "৳1,20,000" for whole taka, "৳12.50" otherwise. Grouped in lakh, as in Bangladesh.
String money(int? paisa, {bool exact = false}) {
  if (paisa == null) return '—';
  final digits = (paisa.abs() ~/ 100).toString();
  final head = digits.length > 3 ? digits.substring(0, digits.length - 3) : '';
  final grouped = head.isEmpty ? digits : '${head.replaceAllMapped(RegExp(r'\B(?=(\d\d)+$)'), (_) => ',')},${digits.substring(digits.length - 3)}';
  final rest = exact || paisa % 100 != 0 ? '.${(paisa.abs() % 100).toString().padLeft(2, '0')}' : '';
  return '$taka${paisa < 0 ? '-' : ''}$grouped$rest';
}

/// What someone typed in taka, as paisa. Null when it isn't a number.
int? toPaisa(String value) {
  final n = double.tryParse(value.replaceAll(RegExp(r'[৳,\s]'), ''));
  return n == null || !n.isFinite ? null : (n * 100).round();
}
