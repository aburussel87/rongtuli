import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/data/json.dart';
import '../../core/data/paged.dart';
import '../../core/format.dart';
import '../../core/live/topics.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';

typedef _Notice = ({String id, String text, String? link, bool read, DateTime at});

_Notice _noticeOf(Json j) => (id: j['id'] as String, text: j['text'] as String, link: j['link'] as String?, read: j['readAt'] != null, at: dateOf(j['createdAt'])!);

final _noticesProvider = AsyncNotifierProvider.autoDispose<PagedNotifier<_Notice>, Paged<_Notice>>(() => PagedNotifier('/notifications', const {'limit': 30}, _noticeOf, (n) => n.id, topics: const ['notifications']));

class NotificationsPage extends ConsumerStatefulWidget {
  const NotificationsPage({super.key});

  @override
  ConsumerState<NotificationsPage> createState() => _NotificationsPageState();
}

class _NotificationsPageState extends ConsumerState<NotificationsPage> {
  bool _busy = false;

  Future<void> _readAll() async {
    setState(() => _busy = true);
    try {
      await ref.read(apiProvider).post<Object?>('/notifications/read-all');
      if (mounted) ref.read(topicProvider('notifications').notifier).changed();
    } catch (e) {
      ref.read(toastsProvider.notifier).bad(e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _open(_Notice n) {
    if (!n.read) {
      final topic = ref.read(topicProvider('notifications').notifier);
      ref.read(apiProvider).post<Object?>('/notifications/${n.id}/read').then((_) => topic.changed(), onError: (_) {});
    }
    // Links are always paths written by the server.
    if (n.link?.startsWith('/') ?? false) context.open(n.link!);
  }

  @override
  Widget build(BuildContext context) {
    final notices = ref.watch(_noticesProvider);
    final items = notices.value?.items ?? const <_Notice>[];
    return PageBody(onRefresh: () => ref.refresh(_noticesProvider.future), slivers: [
      SliverToBoxAdapter(
        child: PageHeader(title: 'Notifications', icon: TIcons.bell, action: items.any((n) => !n.read) ? Button('Mark all read', small: true, kind: Btn.soft, busy: _busy, onTap: _readAll) : null),
      ),
      if (!notices.hasValue)
        SliverToBoxAdapter(child: Loaded(notices, loader: const Skeleton(Shape.rows), builder: (_) => const SizedBox(), retry: () => ref.invalidate(_noticesProvider)))
      else if (items.isEmpty)
        SliverToBoxAdapter(
            child: Empty(title: "You're all caught up", body: 'Sales, commission updates, follows, likes and comments show up here.', action: Button('Back to feed', onTap: () => context.open('/'))))
      else
        SliverToBoxAdapter(child: TulioCard(clip: true, child: Column(children: [for (final (i, n) in items.indexed) _row(context, n, i == 0)]))),
      LoadMore(list: notices.value, onMore: ref.read(_noticesProvider.notifier).loadMore),
    ]);
  }

  Widget _row(BuildContext context, _Notice n, bool first) {
    final c = context.c;
    return Tap(
      onTap: () => _open(n),
      builder: (context, hover, _) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        decoration: BoxDecoration(color: hover ? c.surface2.withValues(alpha: 0.6) : (n.read ? null : c.primarySoft.withValues(alpha: 0.4)), border: first ? null : Border(top: BorderSide(color: c.line))),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
          Container(width: 8, height: 8, margin: const EdgeInsets.only(top: 6), decoration: BoxDecoration(shape: BoxShape.circle, color: n.read ? null : c.main)),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(n.text, style: context.text(14, weight: n.read ? 400 : 600, colour: n.read ? c.ink2 : c.ink)),
              Text(timeAgo(n.at), style: context.text(12, colour: c.muted)),
            ]),
          ),
        ]),
      ),
      child: const SizedBox(),
    );
  }
}
