const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/// "5 Jan 2027, 6:00 pm", always in Bangladesh time (UTC+6, no summer time).
String bdTime(DateTime at) {
  final t = at.toUtc().add(const Duration(hours: 6));
  final hour = t.hour % 12 == 0 ? 12 : t.hour % 12;
  return '${t.day} ${_months[t.month - 1]} ${t.year}, $hour:${t.minute.toString().padLeft(2, '0')} ${t.hour < 12 ? 'am' : 'pm'}';
}
