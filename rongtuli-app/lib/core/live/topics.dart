import 'package:flutter_riverpod/flutter_riverpod.dart';

/// How often each topic changed ("orders", "messages"…). Data that names a topic loads again with it.
class Topic extends Notifier<int> {
  Topic(this.name);
  final String name;

  @override
  int build() => 0;

  void changed() => state++;
}

final topicProvider = NotifierProvider.family<Topic, int, String>(Topic.new);

/// Every topic the server speaks of: see realtime.service.ts in the backend.
const topics = ['notifications', 'messages', 'orders', 'commissions', 'cart', 'artworks', 'payouts', 'disputes', 'plan', 'promotions', 'jobs'];
