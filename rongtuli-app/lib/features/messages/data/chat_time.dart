import 'models.dart';

/// Messages from one person this close together are drawn as one block.
const _runGap = Duration(minutes: 5);
const _days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const _longMonths = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

bool _sameDay(DateTime a, DateTime b) => a.year == b.year && a.month == b.month && a.day == b.day;

/// `a` came before `b`; null at the start of the chat.
bool newDay(Message? a, Message b) => a == null || !_sameDay(a.createdAt, b.createdAt);

bool sameRun(Message? a, Message? b) =>
    a != null && b != null && !a.isSystem && !b.isSystem && a.sender?.id == b.sender?.id && !newDay(a, b) && b.createdAt.difference(a.createdAt) < _runGap;

/// "10:42", in a message.
String clock(DateTime at) => '${'${at.hour}'.padLeft(2, '0')}:${'${at.minute}'.padLeft(2, '0')}';

/// "Today", "Yesterday", "Mon, 12 Dec": above a day's messages.
String dayLabel(DateTime at, [DateTime? today]) {
  final now = today ?? DateTime.now();
  if (_sameDay(at, now)) return 'Today';
  if (_sameDay(at, DateTime(now.year, now.month, now.day - 1))) return 'Yesterday';
  return '${_days[at.weekday - 1]}, ${at.day} ${_months[at.month - 1]}${at.year == now.year ? '' : ' ${at.year}'}';
}

/// "10:42" today, "Mon" this week, "12 Dec" before that: in the list of chats.
String shortTime(DateTime at, [DateTime? today]) {
  final now = today ?? DateTime.now();
  if (_sameDay(at, now)) return clock(at);
  if (now.difference(at) < const Duration(days: 6)) return _days[at.weekday - 1];
  return '${at.day} ${_months[at.month - 1]}${at.year == now.year ? '' : ' ${'${at.year % 100}'.padLeft(2, '0')}'}';
}

String shortDate(DateTime at) => '${at.day} ${_months[at.month - 1]} ${at.year}';
String monthLabel(DateTime at) => '${_longMonths[at.month - 1]} ${at.year}';
