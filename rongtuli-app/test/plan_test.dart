import 'package:flutter_test/flutter_test.dart';
import 'package:tulio/features/plan/data.dart';

void main() {
  Plan plan(Map<String, dynamic> more) => Plan.fromJson({'status': 'ACTIVE', 'until': '2027-03-07T06:00:00Z', 'monthlyCents': 30000, 'freeArtworks': 5, 'artworks': 2, 'hidden': 0, 'payments': <dynamic>[], ...more});

  test('says how many free days from Tulio are left', () {
    expect(plan({'gift': {'from': null, 'until': '2027-03-07T06:00:00Z', 'daysLeft': 8}}).explained, 'Free days from Tulio: 8 days left, until Mar 7, 2027. After that it is ৳300 a month.');
  });

  test('says when free days start, after a paid month or the free period', () {
    const gift = {'from': '2027-02-25T06:00:00Z', 'until': '2027-03-07T06:00:00Z', 'daysLeft': 10};
    expect(plan({'gift': gift}).explained, 'Paid until Feb 25, 2027. Then you have 10 free days from Tulio, until Mar 7, 2027. After that it is ৳300 a month.');
    expect(plan({'gift': gift, 'status': 'FREE', 'until': '2027-02-25T06:00:00Z'}).explained, contains('Then you have 10 free days from Tulio, until Mar 7, 2027.'));
  });

  test('an older server that says nothing about free days still works', () {
    expect(plan({}).explained, 'Paid until Mar 7, 2027. The next payment is ৳300.');
  });
}
