import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/session.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import 'data/chat_time.dart';
import 'data/models.dart';
import 'data/presence.dart';
import 'widgets.dart';

/// One chat in the list: who, their latest message with ticks or "typing…", when, and how many are unread.
class ConversationRow extends ConsumerWidget {
  const ConversationRow(this.chat, {super.key, required this.active, required this.onTap});
  final Conversation chat;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.c;
    final me = ref.watch(memberIdProvider);
    final typing = ref.watch(typingProvider.select((all) => all[chat.id]?.any((id) => id != me) ?? false));
    final who = chat.people.firstOrNull;
    final last = chat.last;
    final mine = last != null && !last.isSystem && last.senderId == me;
    final unread = active ? 0 : chat.unread;
    Text line(String text, TextStyle style) => Text(text, maxLines: 1, overflow: TextOverflow.ellipsis, style: style);
    return Tap(
      selected: active,
      onTap: onTap,
      builder: (context, hover, child) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
        decoration: BoxDecoration(color: active ? c.primarySoft : (hover ? c.page : null), borderRadius: BorderRadius.circular(12)),
        child: child,
      ),
      child: Row(spacing: 12, children: [
        PersonPhoto(who?.author, size: 44),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(spacing: 8, children: [
              Expanded(child: line(who?.name ?? 'Deleted account', context.text(14, weight: unread > 0 ? 700 : 600))),
              if (last != null) Text(shortTime(last.createdAt), style: context.text(11, weight: unread > 0 ? 600 : 400, colour: unread > 0 ? c.primaryText : c.muted)),
            ]),
            if (chat.commission case final job?) line('#${job.number} ${job.title}', context.text(11, weight: 600, colour: c.primaryText)),
            const SizedBox(height: 2),
            Row(spacing: 6, children: [
              if (typing)
                Expanded(child: line('typing…', context.text(12, weight: 500, colour: c.primaryText)))
              else ...[
                if (mine) TickIcon(tickOf(last.createdAt, chat.people), colour: c.muted, seen: c.primaryText),
                Expanded(child: line(last == null ? 'No messages yet' : '${mine ? 'You: ' : ''}${last.body.replaceAll('\n', ' ')}', context.text(12, weight: unread > 0 ? 600 : 400, colour: unread > 0 ? c.ink : c.muted))),
              ],
              if (unread > 0)
                Semantics(
                  label: '$unread unread',
                  child: Container(
                    height: 20,
                    constraints: const BoxConstraints(minWidth: 20),
                    padding: const EdgeInsets.symmetric(horizontal: 6),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: c.main, borderRadius: BorderRadius.circular(99)),
                    child: ExcludeSemantics(child: Text(unread > 99 ? '99+' : '$unread', style: context.text(11, weight: 700, colour: Colors.white, height: 1))),
                  ),
                ),
            ]),
          ]),
        ),
      ]),
    );
  }
}
