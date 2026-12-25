import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/live/live.dart';
import '../../../core/session.dart';
import '../../../core/theme/theme.dart';
import '../../../core/toasts.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/ui/ui.dart';
import '../bubble/message_bubble.dart';
import '../bubble/message_menu.dart';
import '../compose/composer.dart';
import '../data/models.dart';
import '../data/outbox.dart';
import '../data/presence.dart';
import '../data/thread.dart';
import '../../protect/protect_note.dart';
import '../widgets.dart';
import 'chat_library.dart';
import 'message_list.dart';
import 'photo_viewer.dart';
import 'reactions_list.dart';
import 'thread_header.dart';
import 'unsend.dart';

/// A chat: header, messages and message box, filling the space it is given. Give it a key per chat.
class ThreadView extends ConsumerStatefulWidget {
  const ThreadView(this.id, {super.key, this.place});
  final String id;

  /// The address of the page this chat is part of. Without it the chat has the page to itself.
  final String? place;

  @override
  ConsumerState<ThreadView> createState() => _ThreadViewState();
}

class _ThreadViewState extends ConsumerState<ThreadView> {
  final _list = GlobalKey<MessageListState>();
  final _composer = GlobalKey<ComposerState>();
  late final AppLifecycleListener _life;
  /// Read at once: closing needs it, when `ref` can no longer be used.
  late final Map<String, String> _places;
  Message? _replyTo, _editing;

  /// The last message I told the server I've read.
  String? _readUpTo;

  String get id => widget.id;
  ThreadNotifier get _thread => ref.read(threadProvider(id).notifier);

  @override
  void initState() {
    super.initState();
    _places = ref.read(chatPlacesProvider);
    if (widget.place case final place?) _places[id] = place;
    _life = AppLifecycleListener(onShow: _markRead);
    // Seen before: shown at once, and brought up to date.
    if (ref.read(threadProvider(id)).hasValue) Future.microtask(() => mounted ? _thread.refresh() : null);
    // The right mouse button opens a message's options, not the browser's menu.
    if (kIsWeb) BrowserContextMenu.disableContextMenu();
    WidgetsBinding.instance.addPostFrameCallback((_) => _markRead());
  }

  @override
  void dispose() {
    if (_places[id] == widget.place) _places.remove(id);
    if (kIsWeb) BrowserContextMenu.enableContextMenu();
    _life.dispose();
    super.dispose();
  }

  /// Only while the chat is really on screen, so the sender's "Seen" is honest.
  Future<void> _markRead() async {
    if (!mounted || !appVisible || ref.read(herePathProvider) != (widget.place ?? '/messages/$id')) return;
    final last = ref.read(threadProvider(id)).value?.messages.where((m) => m.stored).lastOrNull;
    if (last == null || last.id == _readUpTo) return;
    _readUpTo = last.id;
    try {
      await _thread.markRead();
    } catch (_) {
      // Tried again with the next message, or when the app comes back.
      _readUpTo = null;
    }
  }

  Future<void> _try(Future<void> Function() action) async {
    final toasts = ref.read(toastsProvider.notifier);
    try {
      await action();
    } catch (e) {
      toasts.bad(e);
    }
  }

  void _reply(Message m) {
    setState(() {
      _editing = null;
      _replyTo = m;
    });
    _composer.currentState?.focus();
  }

  void _edit(Message m) => setState(() {
        _replyTo = null;
        _editing = m;
      });

  Future<void> _jump(String messageId) async {
    if (!await (_list.currentState?.jumpTo(messageId) ?? Future.value(false)) && mounted) ref.read(toastsProvider.notifier).show('That message is no longer in this chat');
  }

  void _menu(Message m, Rect at, MenuMode mode, Widget copy) {
    final me = ref.read(memberIdProvider);
    final mine = m.sender?.id == me;
    final emoji = m.reactions.where((r) => r.userId == me).firstOrNull?.emoji;
    // The keyboard would cover the bar at the bottom.
    if (isTouch) FocusManager.instance.primaryFocus?.unfocus();
    showMessageMenu(
      context,
      at: at,
      mode: mode,
      copy: copy,
      mine: mine,
      myEmoji: emoji,
      onReact: (e) => _try(() => _thread.react(m.id, e == emoji ? null : e)),
      items: [
        (label: 'Reply', icon: TIcons.reply, run: () => _reply(m), danger: false),
        if (m.canEdit(me)) (label: 'Edit', icon: TIcons.pencil, run: () => _edit(m), danger: false),
        if (m.body.isNotEmpty) (label: 'Copy', icon: TIcons.copy, run: () => _copy(m), danger: false),
        if (mine) (label: 'Unsend', icon: TIcons.trash, run: () => _unsend(m), danger: true),
      ],
    );
  }

  Future<void> _copy(Message m) => _try(() async {
        await Clipboard.setData(ClipboardData(text: m.body));
        if (mounted) ref.read(toastsProvider.notifier).good('Copied');
      });

  Future<void> _unsend(Message m) async {
    final gone = await showModal<bool>(context, title: 'Unsend message?', builder: (_) => Unsend(id, m.id));
    if (!(gone ?? false) || !mounted) return;
    setState(() {
      if (_replyTo?.id == m.id) _replyTo = null;
      if (_editing?.id == m.id) _editing = null;
    });
  }

  void _whoReacted(Message m) {
    final people = ref.read(threadProvider(id)).value?.participants ?? const <ThreadPerson>[];
    showModal<void>(context, title: 'Reactions', builder: (_) => ReactionsList(m: m, people: people, me: ref.read(memberIdProvider), onRemove: () => _try(() => _thread.react(m.id, null))));
  }

  Future<void> _library() async {
    final message = await showModal<String>(context, title: 'Media, files & links', builder: (_) => ChatLibrary(id));
    if (message != null && mounted) await _jump(message);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    ref.listen(threadProvider(id), (_, _) => _markRead());
    ref.listen(herePathProvider, (_, _) => _markRead());
    final state = ref.watch(threadProvider(id));
    final me = ref.watch(memberIdProvider);
    final typingIds = ref.watch(typingProvider.select((all) => all[id])) ?? const <String>{};
    final thread = state.value;
    final others = [...?thread?.participants.where((p) => p.id != me)];
    final typing = [...others.where((p) => typingIds.contains(p.id))];
    return ColoredBox(
      color: c.surface,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        ThreadHeader(person: others.firstOrNull, typing: typing.isNotEmpty, commission: thread?.commission, alone: widget.place == null, onLibrary: _library),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.line))),
          child: Row(mainAxisAlignment: MainAxisAlignment.center, spacing: 4, children: [
            Text('Deal and pay on Tulio only.', style: context.text(11.5, colour: c.muted)),
            TextLink('Why', size: 11.5, onTap: () => openProtectPage(context)),
          ]),
        ),
        Expanded(
          child: ColoredBox(
            color: c.page,
            child: Loaded(
              state,
              loader: const Center(child: Loader()),
              retry: () => ref.invalidate(threadProvider(id)),
              error: (e) => Center(child: SingleChildScrollView(child: Empty(title: "This didn't load", body: '$e', action: Button('Try again', onTap: () => ref.invalidate(threadProvider(id)))))),
              builder: (Thread t) => t.messages.isEmpty && typing.isEmpty ? _hello(context, others.firstOrNull) : _messages(t, me, typing),
            ),
          ),
        ),
        Composer(id, key: _composer, replyTo: _replyTo, editing: _editing, onReplyDone: () => setState(() => _replyTo = null), onEditDone: () => setState(() => _editing = null)),
      ]),
    );
  }

  Widget _messages(Thread t, String? me, List<ThreadPerson> typing) => MessageList(
        key: _list,
        thread: t,
        me: me,
        typing: typing,
        loadOlder: _thread.loadOlder,
        actions: MessageActions(
          onReply: _reply,
          onMenu: _menu,
          onShowReactions: _whoReacted,
          onJump: _jump,
          onRetry: (m) => _try(() => _thread.send(m)),
          onDiscard: (m) {
            ref.read(outboxProvider).forget(m);
            _thread.drop(m.id);
          },
          onOpenPhoto: (photos, i) => showPhotos(context, id, [for (final p in photos) (photo: p, caption: null, messageId: null)], i),
        ),
      );

  Widget _hello(BuildContext context, ThreadPerson? other) => other == null
      ? const SizedBox.shrink()
      : Center(
          child: SingleChildScrollView(
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              PersonPhoto(other.author, size: 64, dot: false),
              const SizedBox(height: 12),
              Text(other.name, style: context.text(16, weight: 600)),
              Text('Say hello 👋', style: context.text(14, colour: context.c.muted)),
            ]),
          ),
        );
}
