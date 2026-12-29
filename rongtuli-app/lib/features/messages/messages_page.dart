import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/data/json.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import 'conversation_row.dart';
import 'data/conversations.dart';
import 'data/models.dart';
import 'people_search.dart';
import 'thread/thread_view.dart';

/// Messages. Wider screens: the chats on the left and the open one on the right. Phones: the list, and an
/// open chat over the whole screen (SiteShell takes the header and the bottom bar away).
class MessagesPage extends StatelessWidget {
  const MessagesPage({super.key, this.open});

  /// The open chat.
  final String? open;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final id = open;
    final thread = id == null ? null : ThreadView(id, key: ValueKey(id));
    if (!context.isMedium) {
      final page = thread ?? ColoredBox(color: c.surface, child: const _Chats());
      return context.isWide && id == null ? Padding(padding: const EdgeInsets.all(24), child: ClipRRect(borderRadius: BorderRadius.circular(cardRadius), child: page)) : page;
    }
    return Padding(
      padding: EdgeInsets.symmetric(vertical: 24, horizontal: context.isLaptop ? 0 : 24),
      child: DecoratedBox(
        position: DecorationPosition.foreground,
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(cardRadius), border: Border.all(color: c.line)),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(cardRadius),
          child: ColoredBox(
            color: c.surface,
            child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Container(
                width: MediaQuery.sizeOf(context).width >= 1536 ? 384 : (context.isLaptop && !context.hasRail ? 288 : 320),
                decoration: BoxDecoration(border: Border(right: BorderSide(color: c.line))),
                child: _Chats(open: id),
              ),
              Expanded(child: thread ?? const _Pick()),
            ]),
          ),
        ),
      ),
    );
  }
}

/// Before a chat is chosen.
class _Pick extends StatelessWidget {
  const _Pick();

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return ColoredBox(
      color: c.page,
      child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
        Container(width: 64, height: 64, alignment: Alignment.center, decoration: BoxDecoration(shape: BoxShape.circle, color: c.primarySoft), child: Ico(TIcons.bubble, size: 32, colour: c.primaryText)),
        const SizedBox(height: 16),
        Text('Pick a chat', style: context.text(16, weight: 600)),
        const SizedBox(height: 4),
        Text('Or start a new one with someone on Tulio.', textAlign: TextAlign.center, style: context.text(14, colour: c.muted)),
      ]),
    );
  }
}

class _Chats extends ConsumerStatefulWidget {
  const _Chats({this.open});
  final String? open;

  @override
  ConsumerState<_Chats> createState() => _ChatsState();
}

class _ChatsState extends ConsumerState<_Chats> {
  String _words = '', _search = '';
  Timer? _pause;
  String? _opening;

  @override
  void dispose() {
    _pause?.cancel();
    super.dispose();
  }

  void _type(String text) {
    setState(() => _words = text.trim().toLowerCase());
    _pause?.cancel();
    _pause = Timer(const Duration(milliseconds: 200), () => setState(() => _search = _words));
  }

  /// Opens the chat with someone found, new or not.
  Future<void> _start(String username) async {
    if (_opening != null) return;
    setState(() => _opening = username);
    try {
      final chat = await ref.read(apiProvider).post<Json>('/conversations/with/${Uri.encodeComponent(username)}');
      ref.read(conversationsProvider.notifier).refresh();
      if (mounted) _open(chat['id'] as String);
    } catch (e) {
      ref.read(toastsProvider.notifier).bad(e);
    }
    if (mounted) setState(() => _opening = null);
  }

  /// Beside the list, one chat takes the place of the other; on phones it goes on top, to come back from.
  void _open(String id) => context.isMedium ? context.go('/messages/$id') : context.open('/messages/$id');

  Future<void> _new() async {
    final id = await showModal<String>(context, title: 'New chat', builder: (_) => const PeopleSearch());
    if (id == null || !mounted) return;
    ref.read(conversationsProvider.notifier).refresh();
    _open(id);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Row(children: [
          Expanded(child: Semantics(header: true, child: Text('Chats', style: context.title(24)))),
          IconTap(label: 'New chat', pad: 10, onTap: _new, child: const Ico(TIcons.squarePen)),
        ]),
      ),
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
        child: TextBox(height: 40, size: 14, hint: 'Search chats…', label: 'Search chats', lead: Ico(TIcons.search, size: 16, colour: c.muted), onChanged: _type),
      ),
      Expanded(
        child: Loaded(
          ref.watch(conversationsProvider),
          loader: const FilledSkeleton(Shape.chats),
          retry: () => ref.invalidate(conversationsProvider),
          builder: _list,
        ),
      ),
    ]);
  }

  Widget _list(List<Conversation> all) {
    final c = context.c;
    if (all.isEmpty && _words.isEmpty) {
      return SingleChildScrollView(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 40),
        child: Column(children: [
          Ico(TIcons.bubble, size: 40, colour: c.primaryText.withValues(alpha: 0.5)),
          const SizedBox(height: 12),
          Text('No chats yet', style: context.text(16, weight: 600)),
          const SizedBox(height: 4),
          Text('Message an artist, or anyone else on Tulio.', textAlign: TextAlign.center, style: context.text(14, colour: c.muted)),
          const SizedBox(height: 16),
          Button('Start a chat', onTap: _new),
        ]),
      );
    }
    final shown = [...all.where((chat) => chat.matches(_words))];
    final found = isLongEnough(_words) && isLongEnough(_search) ? ref.watch(peopleProvider(_search)) : null;
    // Someone whose chat is already listed isn't repeated; a commission's chat is another one.
    final listed = {for (final chat in shown) if (chat.commission == null) chat.people.firstOrNull?.author.username};
    final more = [...?found?.value?.where((f) => !listed.contains(f.person.author.username))];
    if (shown.isEmpty && more.isEmpty) {
      final searching = isLongEnough(_words) && (_words != _search || (found?.isLoading ?? false));
      return Padding(padding: const EdgeInsets.symmetric(vertical: 32), child: Text(searching ? 'Searching…' : 'No chats or people match.', textAlign: TextAlign.center, style: context.text(14, colour: c.muted)));
    }
    final before = shown.length + (more.isEmpty ? 0 : 1);
    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
      itemCount: before + more.length,
      itemBuilder: (_, i) {
        if (i < shown.length) return ConversationRow(shown[i], key: ValueKey(shown[i].id), active: shown[i].id == widget.open, onTap: () => _open(shown[i].id));
        if (i < before) return Padding(padding: const EdgeInsets.fromLTRB(8, 16, 8, 4), child: Text('MORE PEOPLE ON TULIO', style: context.text(12, weight: 600, colour: c.muted, spacing: 0.025)));
        final who = more[i - before].person.author.username;
        return FoundPersonRow(more[i - before], key: ValueKey(who), opening: _opening == who, onTap: () => _start(who));
      },
    );
  }
}
