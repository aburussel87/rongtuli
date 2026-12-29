import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/data/paged.dart';
import '../../core/providers.dart';

/// A receipt in words. The API writes it new every time; nothing is stored.
class Receipt {
  Receipt.fromJson(Json j)
      : title = j['title'] as String,
        number = j['number'] as String,
        at = j['at'] as String,
        madeAt = j['madeAt'] as String,
        people = listOf(j['people'], (p) => (role: p['role'] as String, name: p['name'] as String)),
        lines = listOf(j['lines'], (l) => (text: l['text'] as String, note: l['note'] as String?, amount: l['amount'] as String?)),
        totals = listOf(j['totals'], (t) => (label: t['label'] as String, amount: t['amount'] as String, strong: t['strong'] as bool? ?? false)),
        facts = listOf(j['facts'], (f) => (label: f['label'] as String, value: f['value'] as String)),
        status = j['status'] as String,
        test = j['test'] as bool;

  final String title, number, at, madeAt, status;
  final List<({String role, String name})> people;
  final List<({String text, String? note, String? amount})> lines;
  final List<({String label, String amount, bool strong})> totals;
  final List<({String label, String value})> facts;

  /// No real money moved.
  final bool test;
}

/// Made new for every look, so it is never kept.
final receiptProvider = FutureProvider.autoDispose.family<Receipt, String>((ref, path) async => Receipt.fromJson(await ref.read(apiProvider).get<Json>(path)));

/// `amountCents`: null for a change of owner. `incoming`: a sale.
typedef ReceiptRow = ({String kind, String id, String title, int? amountCents, bool incoming, DateTime at});
ReceiptRow _row(Json j) => (kind: j['kind'] as String, id: j['id'] as String, title: j['title'] as String, amountCents: j['amountCents'] as int?, incoming: j['incoming'] as bool, at: dateOf(j['at'])!);

final receiptsProvider = AsyncNotifierProvider.autoDispose<PagedNotifier<ReceiptRow>, Paged<ReceiptRow>>(
    () => PagedNotifier('/receipts', {'limit': 30}, _row, (r) => '${r.kind}${r.id}', topics: const ['orders', 'commissions', 'plan', 'ownership']));
