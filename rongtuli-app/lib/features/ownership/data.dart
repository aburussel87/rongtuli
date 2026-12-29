import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/live/topics.dart';
import '../../core/providers.dart';
import '../../core/vault/transfer.dart';
import '../artworks/models.dart';

/// A paid original on its way from the seller to the buyer.
class Transfer {
  Transfer.fromJson(Json j)
      : id = j['id'] as String,
        originalId = j['originalId'] as String,
        artworkId = (j['artwork'] as Json)['id'] as String,
        title = (j['artwork'] as Json)['title'] as String,
        commissioned = (j['artwork'] as Json)['slug'] == null,
        orderId = (j['order'] as Json)['id'] as String,
        orderCode = (j['order'] as Json)['code'] as String,
        to = maybe(j['to'], authorOf),
        toKeys = maybe(j['toKeys'], (k) => (x: k['publicX'] as String, ed: k['publicEd'] as String)),
        sendAgain = j['sendAgain'] as bool,
        problem = j['problem'] as String?,
        records = listOf(j['records'], recordFrom),
        offer = maybe(j['offer'], offerFrom);

  final String id, originalId, artworkId, title, orderId;

  /// "T2612290001", or "#18" for a commission.
  final String orderCode;

  /// It was made in a commission: `orderId` and `artworkId` are the commission's.
  final bool commissioned;
  final Author? to;

  /// The buyer's public keys. Null until they made them.
  final ({String x, String ed})? toKeys;
  final bool sendAgain;

  /// Why it can't change hands right now.
  final String? problem;
  final List<OwnershipRecord> records;

  /// Only for the buyer.
  final Offer? offer;

  TransferFacts get facts => (originalId: originalId, artworkId: artworkId, orderId: orderId, records: records);
}

/// "I would like to own this", asked in a chat.
class OwnershipRequest {
  OwnershipRequest.fromJson(Json j)
      : status = j['status'] as String,
        mine = j['side'] == 'buyer',
        buyer = (j['buyer'] as Json)['displayName'] as String,
        slug = (j['artwork'] as Json)['slug'] as String,
        title = (j['artwork'] as Json)['title'] as String,
        imageUrl = (j['artwork'] as Json)['imageUrl'] as String?,
        available = j['available'] as bool,
        priceCents = j['priceCents'] as int?,
        listingId = j['listingId'] as String?,
        order = maybe(j['order'], (o) => (id: o['id'] as String, code: o['code'] as String));

  /// OPEN, PRICED, DECLINED, WITHDRAWN or PAID.
  final String status, buyer, slug, title;

  /// I am the one who asks. Otherwise I own it.
  final bool mine;
  final bool available;
  final String? imageUrl;
  final int? priceCents;

  /// What the buyer pays for; null when it can't be bought.
  final String? listingId;
  final ({String id, String code})? order;

  bool get isOpen => status == 'OPEN' || status == 'PRICED';
}

final requestProvider = FutureProvider.autoDispose.family<OwnershipRequest, String>((ref, id) async => OwnershipRequest.fromJson(await ref.fetch('/ownership-requests/$id', topics: ['ownership'])));

typedef OwnerEntry = ({String event, Author? to, DateTime at});
final ownersProvider = FutureProvider.autoDispose.family<List<OwnerEntry>, String>(
    (ref, artworkId) async => listOf((await ref.fetch<Json>('/artworks/$artworkId/ownership', topics: ['ownership']))['records'], (r) => (event: r['event'] as String, to: maybe(r['to'], authorOf), at: dateOf(r['createdAt'])!)));

typedef Viewer = ({Author who, bool shareAgain});
typedef Viewers = ({String originalId, List<Viewer> people});
List<Viewer> viewersOf(Json j) => listOf(j['viewers'], (v) => (who: authorOf(v), shareAgain: v['shareAgain'] as bool));
final viewersProvider = FutureProvider.autoDispose.family<Viewers, String>((ref, artworkId) async {
  final id = (await ref.fetch<Json>('/artworks/$artworkId/original', topics: ['ownership']))['id'] as String;
  return (originalId: id, people: viewersOf(await ref.fetch<Json>('/originals/$id/viewers')));
});

/// Everything that shows who owns what asks again.
const ownershipTopics = ['ownership', 'orders', 'commissions', 'artworks'];

extension OwnershipChanged on WidgetRef {
  void ownershipChanged() {
    for (final topic in ownershipTopics) {
      read(topicProvider(topic).notifier).changed();
    }
  }
}
