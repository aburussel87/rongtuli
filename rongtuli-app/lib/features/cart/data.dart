import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/providers.dart';

class CartItem {
  CartItem.fromJson(Json j)
      : id = j['id'] as String,
        quantity = j['quantity'] as int,
        type = j['type'] as String,
        name = j['name'] as String,
        priceCents = j['priceCents'] as int,
        shippingCents = j['shippingCents'] as int,
        remaining = j['remaining'] as int?,
        available = j['available'] as bool,
        problem = j['problem'] as String?,
        slug = (j['artwork'] as Json)['slug'] as String,
        title = (j['artwork'] as Json)['title'] as String,
        imageUrl = (j['artwork'] as Json)['imageUrl'] as String?,
        artist = (j['artist'] as Json)['displayName'] as String;

  final String id, type, name, slug, title, artist;
  final String? problem, imageUrl;
  final int quantity, priceCents, shippingCents;
  final int? remaining;
  final bool available;
}

typedef Cart = ({List<CartItem> items, int subtotalCents, int shippingCents});

final cartProvider = FutureProvider.autoDispose<Cart>((ref) async {
  final j = await ref.fetch<Json>('/cart', topics: ['cart']);
  return (items: listOf(j['items'], CartItem.fromJson), subtotalCents: j['subtotalCents'] as int, shippingCents: j['shippingCents'] as int);
});
