/// Whole days from today, or from `from`, to that day.
int daysTo(DateTime day, [DateTime? from]) {
  final start = from ?? DateTime.now();
  return DateTime.utc(day.year, day.month, day.day).difference(DateTime.utc(start.year, start.month, start.day)).inDays;
}

DateTime daysAfter(DateTime day, int n) => DateTime(day.year, day.month, day.day + n);
