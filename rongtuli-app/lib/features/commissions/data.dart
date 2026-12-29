import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/data/paged.dart';
import '../../core/providers.dart';
import '../../widgets/ui/pill.dart';
import '../address/data.dart';
import '../artists/data.dart';
import '../artworks/models.dart';
import '../disputes/data.dart';
import '../orders/data.dart' show GivenReview, TransferLink, givenReview;
import '../posting/words.dart';

class Commission {
  Commission.fromJson(Json j)
      : id = j['id'] as String,
        number = j['number'] as int,
        title = j['title'] as String,
        packageName = j['packageName'] as String,
        status = j['status'] as String,
        commercial = j['intendedUse'] == 'COMMERCIAL',
        startingPriceCents = j['startingPriceCents'] as int,
        quoteCents = j['quoteCents'] as int?,
        budgetCents = j['budgetCents'] as int?,
        form = WorkForm.of(j['form']),
        isIncomplete = j['incompleteAt'] != null,
        hasArrived = j['arrivedAt'] != null,
        dueDate = dayIn(j['dueDate']),
        createdAt = dateOf(j['createdAt'] ?? (j['timestamps'] as Json)['createdAt'])!,
        buyer = maybe(j['buyer'], authorOf),
        artist = maybe(j['artist'], authorOf);

  final String id, title, packageName, status;
  final int number, startingPriceCents;
  final int? quoteCents, budgetCents;
  final bool commercial;

  /// Null: from before there was a difference. It ends with a plain file.
  final WorkForm? form;

  /// `isIncomplete`: the time ran out. `hasArrived`: the buyer has the parcel, or owns the original.
  final bool isIncomplete, hasArrived;
  final DateTime? dueDate;
  final DateTime createdAt;
  final Author? buyer, artist;

  /// The time ran out, and nothing was decided about it yet.
  bool get ranOut => isIncomplete && (status == 'IN_PROGRESS' || status == 'COLOUR_PASS');

  /// Handed in, and the buyer doesn't have it yet.
  bool get onItsWay => status == 'FINAL_PREVIEW' && form != null && !hasArrived;
  int get priceCents => quoteCents ?? startingPriceCents;
}

typedef MoreTime = ({int days, String? reason, String status});
typedef CommissionFile = ({String id, String kind, DateTime createdAt});

class CommissionDetail extends Commission {
  CommissionDetail.fromJson(super.j)
      : brief = j['brief'] as String,
        neededBy = dayIn(j['neededBy']),
        deliveryDays = j['deliveryDays'] as int? ?? 0,
        workDue = dayIn(j['workDueDate']),
        caseUntil = dateOf(j['caseUntil']),
        startedAt = dateOf((j['timestamps'] as Json?)?['paidAt'] ?? (j['timestamps'] as Json?)?['acceptedAt']),
        extensions = listOf(j['extensions'], (e) => (days: e['days'] as int, reason: e['reason'] as String?, status: e['status'] as String)),
        shipTo = maybe(j['shipTo'], (a) => (name: a['name'] as String, lines: ['${a['street']}', '${a['city']} ${a['postcode'] ?? ''}'.trim(), '${a['country']}'], pin: Place.maybeOf(a['place'])?.pin)),
        carrier = j['carrier'] as String?,
        trackingNumber = j['trackingNumber'] as String?,
        transfer = maybe(j['transfer'], TransferLink.fromJson),
        quoteNote = j['quoteNote'] as String?,
        paidCents = j['paidCents'] as int,
        owedCents = j['owedCents'] as int,
        buyerFeeCents = j['buyerFeeCents'] as int? ?? 0,
        artistFeeCents = j['artistFeeCents'] as int? ?? 0,
        refundCents = j['refundCents'] as int? ?? 0,
        declineReason = j['declineReason'] as String?,
        cancelReason = j['cancelReason'] as String?,
        changeRoundsIncluded = j['changeRoundsIncluded'] as int,
        changeRoundsUsed = j['changeRoundsUsed'] as int,
        isConfirmed = (j['timestamps'] as Json?)?['confirmedAt'] != null,
        autoConfirmAt = dateOf(j['autoConfirmAt']),
        isBuyer = j['role'] == 'buyer',
        isArtist = j['role'] == 'artist',
        stages = listOf(j['stages'], (s) => (label: s['label'] as String, state: s['state'] as String)),
        files = listOf(j['assets'], (a) => (id: a['id'] as String, kind: a['kind'] as String, createdAt: dateOf(a['createdAt'])!)),
        conversationId = j['conversationId'] as String?,
        review = maybe(j['review'], givenReview),
        cases = listOf(j['disputes'], CaseLink.fromJson),
        _actions = {for (final MapEntry(:key, :value) in (j['actions'] as Json).entries) if (value == true) key},
        cancelOutcome = j['cancelOutcome'] as String?,
        super.fromJson();

  final String brief;
  final String? carrier, trackingNumber, quoteNote, declineReason, cancelReason, conversationId, cancelOutcome;

  /// Off the time to work: the piece is on its way.
  final int deliveryDays;

  /// `workDue`: the last day to hand it in or send it. `caseUntil`: until when an incomplete one can still be saved.
  final DateTime? workDue, caseUntil, startedAt;
  final List<MoreTime> extensions;
  MoreTime? get asked => extensions.where((e) => e.status == 'ASKED').firstOrNull;

  /// The artist gets it once it is paid.
  final ({String name, List<String> lines, Point? pin})? shipTo;
  final TransferLink? transfer;

  /// `neededBy`: what the buyer asked for. `autoConfirmAt`: when silence counts as the buyer confirming.
  final DateTime? neededBy, autoConfirmAt;

  /// `owedCents`: the whole quote before accepting, then nothing. Each side only gets its own fees.
  final int paidCents, owedCents, buyerFeeCents, artistFeeCents, refundCents, changeRoundsIncluded, changeRoundsUsed;
  final bool isConfirmed, isBuyer, isArtist;
  final List<({String label, String state})> stages;
  final List<CommissionFile> files;
  final GivenReview? review;
  final List<CaseLink> cases;
  final Set<String> _actions;

  bool can(String action) => _actions.contains(action);
  Author? get other => isBuyer ? artist : buyer;
  CommissionFile? last(String kind) => files.where((f) => f.kind == kind).lastOrNull;
  String filePath(CommissionFile f) => '/commissions/$id/assets/${f.id}';
}

/// The buyer waits, the artist acts, so each reads a status differently.
const _status = {
  'REQUESTED': ('Waiting for quote', 'Reply needed', Tone.warn),
  'QUOTED': ('Quote ready', 'Quote sent', Tone.info),
  'DECLINED': ('Declined', 'Declined', Tone.muted),
  'ACCEPTED': ('Paid and held', 'Start sketching', Tone.info),
  'IN_PROGRESS': ('Sketching', 'Sketch due', Tone.info),
  'SKETCH_REVIEW': ('Review sketch', 'Sketch sent', Tone.warn),
  'COLOUR_PASS': ('Colour pass', 'Final due', Tone.info),
  'FINAL_PREVIEW': ('Confirm the piece', 'Waiting for buyer', Tone.warn),
  'COMPLETED': ('Completed', 'Completed', Tone.good),
  'CANCELLED': ('Cancelled', 'Cancelled', Tone.muted),
  'DISPUTED': ('Case open', 'Case open', Tone.bad),
};

Pill commissionPill(Commission c, {required bool making}) {
  if (c.ranOut) return const Pill('Incomplete', tone: Tone.bad);
  if (c.onItsWay) return c.form == WorkForm.hardCopy ? const Pill('On its way', tone: Tone.info) : Pill(making ? 'Transfer it' : 'Becoming yours', tone: Tone.warn);
  final status = c.status;
  final (buyer, artist, tone) = _status[status] ?? (status, status, Tone.muted);
  return Pill(making ? artist : buyer, tone: tone);
}

/// `group`: requests, active or done.
final commissionsProvider = AsyncNotifierProvider.autoDispose.family<PagedNotifier<Commission>, Paged<Commission>, ({bool making, String group})>(
    (q) => PagedNotifier('/commissions', {'role': q.making ? 'artist' : 'buyer', 'group': q.group, 'limit': 20}, Commission.fromJson, (c) => c.id, topics: const ['commissions']));

final commissionProvider = FutureProvider.autoDispose.family<CommissionDetail, String>((ref, id) async => CommissionDetail.fromJson(await ref.fetch('/commissions/$id', topics: ['commissions', 'disputes'])));

/// What an artist offers, for asking them.
class CommissionInfo {
  CommissionInfo.fromJson(Json j)
      : username = j['username'] as String,
        displayName = j['displayName'] as String,
        avatarUrl = j['avatarUrl'] as String?,
        open = j['commissionsOpen'] as bool,
        slots = j['commissionSlots'] as int,
        replyDays = j['commissionReplyDays'] as int,
        slotsLeft = j['slotsLeft'] as int,
        packages = listOf(j['packages'], CommissionPackage.fromJson),
        changeRounds = j['changeRoundsIncluded'] as int;

  final String username, displayName;
  final String? avatarUrl;
  final bool open;
  final int slots, replyDays, slotsLeft, changeRounds;
  final List<CommissionPackage> packages;
}

final commissionInfoProvider = FutureProvider.autoDispose.family<CommissionInfo, String>((ref, username) async => CommissionInfo.fromJson(await ref.fetch('/artists/$username/commission-info', topics: ['commissions'])));
