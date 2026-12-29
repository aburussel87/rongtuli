import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../artworks/models.dart';

/// A case as an order or commission names it.
class CaseLink {
  CaseLink.fromJson(Json j)
      : id = j['id'] as String,
        status = j['status'] as String,
        createdAt = dateOf(j['createdAt'])!;

  final String id, status;
  final DateTime createdAt;
}

typedef Evidence = ({String id, String body, DateTime createdAt, Author? author, List<EvidenceFile> files});
typedef EvidenceFile = ({String id, bool isPhoto, String name});

class Dispute {
  Dispute.fromJson(Json j)
      : id = j['id'] as String,
        status = j['status'] as String,
        kind = j['kind'] as String,
        reason = j['reason'] as String,
        paidCents = j['paidCents'] as int,
        refundCents = j['refundCents'] as int? ?? 0,
        decisionNote = j['decisionNote'] as String?,
        decidedAt = dateOf(j['decidedAt']),
        createdAt = dateOf(j['createdAt'])!,
        evidenceDueAt = dateOf(j['evidenceDueAt']),
        decisionDueAt = dateOf(j['decisionDueAt']),
        openedBy = maybe(j['openedBy'], authorOf),
        order = maybe(j['order'], (o) => (id: o['id'] as String, number: o['number'] as int, sellerId: (o['seller'] as Json?)?['id'] as String?)),
        commission = maybe(j['commission'], (c) => (id: c['id'] as String, number: c['number'] as int, title: c['title'] as String)),
        evidence = listOf(
            j['evidence'],
            (e) => (
                  id: e['id'] as String,
                  body: e['body'] as String? ?? '',
                  createdAt: dateOf(e['createdAt'])!,
                  author: maybe(e['author'], authorOf),
                  files: listOf(e['files'], (f) => (id: f['id'] as String, isPhoto: f['kind'] == 'IMAGE', name: f['name'] as String)),
                )),
        canAddEvidence = j['canAddEvidence'] as bool? ?? false;

  final String id, status, kind, reason;
  final String? decisionNote;

  /// `paidCents`: everything the buyer paid.
  final int paidCents, refundCents;
  final DateTime createdAt;
  final DateTime? decidedAt, evidenceDueAt, decisionDueAt;
  final Author? openedBy;
  final ({String id, int number, String? sellerId})? order;
  final ({String id, int number, String title})? commission;
  final List<Evidence> evidence;
  final bool canAddEvidence;
}

typedef CaseReason = ({String kind, String label, String hint});

const buyerReasons = <CaseReason>[
  (kind: 'NOT_AS_AGREED', label: 'Not what we agreed', hint: 'Different from the listing or the brief, damaged, or the wrong item'),
  (kind: 'NOT_DELIVERED', label: 'Not delivered', hint: 'The date passed and the artist doesn’t answer'),
  (kind: 'BREAKS_RULES', label: 'Breaks Tulio’s rules', hint: 'AI-generated without saying so, or copied from someone else'),
  (kind: 'OTHER', label: 'Something else', hint: 'Explain it below'),
];
const sellerReasons = <CaseReason>[
  (kind: 'OTHER', label: 'The buyer won’t confirm', hint: 'You delivered what was agreed, and they refuse to release the payment'),
  (kind: 'NOT_AS_AGREED', label: 'They ask for more than agreed', hint: 'Extra work that isn’t in the brief or the listing'),
];

const caseLabel = {'NOT_AS_AGREED': 'Not as agreed', 'NOT_DELIVERED': 'Not delivered', 'BREAKS_RULES': 'Breaks the rules', 'OTHER': 'Other problem'};

final disputeProvider = FutureProvider.autoDispose.family<Dispute, String>((ref, id) async => Dispute.fromJson(await ref.fetch('/disputes/$id', topics: ['disputes', 'orders', 'commissions'])));
