import 'package:flutter/rendering.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/screen.dart';
import '../../../core/theme/theme.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/ui/ui.dart';
import '../bubble/message_bubble.dart';
import '../data/chat_time.dart';
import '../data/models.dart';
import '../widgets.dart';

/// The messages, with the latest at the end of the screen. New ones are followed while the reader is
/// there, and counted while they read further up; older ones load by themselves above.
class MessageList extends StatefulWidget {
  const MessageList({super.key, required this.thread, required this.me, required this.typing, required this.actions, required this.loadOlder});
  final Thread thread;
  final String? me;
  final List<ThreadPerson> typing;
  final MessageActions actions;
  final Future<void> Function() loadOlder;

  @override
  State<MessageList> createState() => MessageListState();
}

class MessageListState extends State<MessageList> {
  /// Closer to the end than this counts as reading the latest messages.
  static const _nearEnd = 120.0, _loadOlderAt = 300.0;
  static const _upward = ValueKey('upward');

  final _scroll = ScrollController();
  final _keys = <String, GlobalKey>{};

  /// Who is typing, and the space under the last message.
  final _tail = GlobalKey();

  /// The last message there was when the reader moved away from the end. What comes after it is laid out
  /// below, so the message they are reading doesn't move. Null as long as they stay at the end.
  String? _split;
  bool _following = true, _loading = false, _failed = false;
  int _below = 0;
  String? _flash;

  List<Message> get _all => widget.thread.messages;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_onScroll);
    WidgetsBinding.instance.addPostFrameCallback((_) => _fill());
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  void didUpdateWidget(MessageList oldWidget) {
    super.didUpdateWidget(oldWidget);
    final before = oldWidget.thread.messages.lastOrNull, last = _all.lastOrNull;
    if (last != null && before != null && last.key != before.key) {
      if (last.sender?.id == widget.me) {
        _following = true;
      } else if (!_following) {
        if (_split == null) {
          _split = before.key;
          // From now on places are measured from the end of what was there, not from the end of the page.
          final tail = _tail.currentContext?.findRenderObject() as RenderBox?;
          if (_scroll.hasClients) _scroll.position.correctBy(-(tail?.size.height ?? 0));
        }
        _below++;
      }
      if (_following) toEnd();
    } else if (_following && widget.typing.length > oldWidget.typing.length) {
      toEnd();
    }
    final keep = {for (final m in _all) m.key};
    _keys.removeWhere((key, _) => !keep.contains(key));
    WidgetsBinding.instance.addPostFrameCallback((_) => _fill());
  }

  double get _fromEnd => _scroll.position.pixels - _scroll.position.minScrollExtent;

  void _onScroll() {
    if (_fromEnd < _nearEnd) {
      _following = true;
      if (_below > 0) setState(() => _below = 0);
    } else if (_scroll.position.userScrollDirection == ScrollDirection.reverse) {
      // Only moving up leaves the end: on the way down it may just not be there yet.
      _following = false;
    }
    _fill();
  }

  /// Loads older messages when there is little left above.
  void _fill() {
    if (!mounted || !_scroll.hasClients || !_scroll.position.hasContentDimensions) return;
    if (_scroll.position.extentAfter < _loadOlderAt && !_failed) _loadOlder();
  }

  Future<bool> _loadOlder() async {
    if (!widget.thread.hasMore) return false;
    if (!_loading) setState(() => _loading = true);
    try {
      await widget.loadOlder();
      _failed = false;
      return true;
    } catch (_) {
      _failed = true;
      return false;
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void toEnd() {
    _following = true;
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted || !_scroll.hasClients) return;
      if (_below > 0) setState(() => _below = 0);
      if (_fromEnd < 1) return;
      await _scroll.animateTo(_scroll.position.minScrollExtent, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
      // The end moves while messages not seen before are measured on the way.
      if (mounted && _following && _scroll.hasClients) _scroll.jumpTo(_scroll.position.minScrollExtent);
    });
  }

  /// Scrolls to a message, loading older ones if needed, and lights it up. False: it isn't in this chat.
  Future<bool> jumpTo(String id) async {
    while (!_all.any((m) => m.id == id)) {
      if (!await _loadOlder() || !mounted) return false;
      await WidgetsBinding.instance.endOfFrame;
    }
    if (!mounted) return false;
    final target = _all.indexWhere((m) => m.id == id);
    final key = _all[target].key;
    // Messages far away aren't laid out: go towards it, a screen at a time.
    for (var tries = 0; _keys[key]?.currentContext == null && tries < 400; tries++) {
      final shown = _all.indexWhere((m) => _keys[m.key]?.currentContext != null);
      if (shown < 0) return false;
      final p = _scroll.position;
      final next = (p.pixels + (target < shown ? 1 : -1) * p.viewportDimension).clamp(p.minScrollExtent, p.maxScrollExtent);
      if (next == p.pixels) break;
      _scroll.jumpTo(next);
      await WidgetsBinding.instance.endOfFrame;
      if (!mounted) return false;
    }
    final there = _keys[key]?.currentContext;
    if (there == null || !there.mounted) return false;
    await Scrollable.ensureVisible(there, alignment: 0.5, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
    if (!mounted) return false;
    _following = _fromEnd < _nearEnd;
    setState(() => _flash = id);
    Future.delayed(const Duration(milliseconds: 1800), () => mounted && _flash == id ? setState(() => _flash = null) : null);
    return true;
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final wide = context.isWide;
    final others = [...widget.thread.participants.where((p) => p.id != widget.me)];
    // "Seen" goes under my latest message, once everyone has seen it.
    final lastMine = _all.where((m) => m.sender?.id == widget.me && !m.isSystem && m.stored).lastOrNull;
    final seen = lastMine != null && tickOf(lastMine.createdAt, others) == Tick.seen;
    final at = _split == null ? -1 : _all.indexWhere((m) => m.key == _split);
    final split = at < 0 ? _all.length : at + 1;

    return LayoutBuilder(builder: (context, box) {
      final width = box.maxWidth - (wide ? 40 : 24);
      Widget message(int i) {
        final m = _all[i];
        final before = i == 0 ? null : _all[i - 1], after = i + 1 < _all.length ? _all[i + 1] : null;
        return KeyedSubtree(
          key: _keys.putIfAbsent(m.key, () => GlobalKey(debugLabel: m.key)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            if (newDay(before, m)) _day(context, m.createdAt),
            if (m.isSystem)
              Padding(padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 24), child: Text(m.body, textAlign: TextAlign.center, style: context.text(12, colour: c.muted)))
            else
              MessageBubble(
                m: m,
                chat: widget.thread.id,
                others: others,
                me: widget.me,
                maxWidth: width * (wide ? 0.7 : 0.85),
                startsRun: !sameRun(before, m),
                endsRun: !sameRun(m, after),
                flash: _flash == m.id,
                actions: widget.actions,
              ),
            if (seen && m.key == lastMine.key) Padding(padding: const EdgeInsets.only(top: 2, bottom: 4), child: Text('Seen', textAlign: TextAlign.right, style: context.text(11, colour: c.muted))),
          ]),
        );
      }

      Widget list(int from, int to, {required bool up, Key? key}) => SliverPadding(
            key: key,
            padding: EdgeInsets.symmetric(horizontal: wide ? 20 : 12),
            sliver: SliverList.builder(
              itemCount: to - from,
              itemBuilder: (_, n) => message(up ? to - 1 - n : from + n),
            ),
          );

      final pad = EdgeInsets.symmetric(horizontal: wide ? 20 : 12);
      return Stack(children: [
        Positioned.fill(
          child: Align(
            // A short chat starts at the top.
            alignment: Alignment.topCenter,
            child: CustomScrollView(
              controller: _scroll,
              reverse: true,
              shrinkWrap: at < 0,
              center: at < 0 ? null : _upward,
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              slivers: [
                SliverToBoxAdapter(child: Padding(key: _tail, padding: pad.copyWith(bottom: 16), child: widget.typing.isEmpty ? const SizedBox.shrink() : TypingBubble(widget.typing))),
                if (at >= 0) list(split, _all.length, up: false),
                list(0, split, up: true, key: _upward),
                SliverToBoxAdapter(child: Padding(padding: pad.copyWith(top: 16), child: _start(context, others.firstOrNull))),
              ],
            ),
          ),
        ),
        if (_below > 0)
          Positioned(
            left: 0,
            right: 0,
            bottom: 12,
            child: Center(
              child: Tap(
                label: '$_below new: go to the latest message',
                onTap: toEnd,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(color: c.main, borderRadius: BorderRadius.circular(99), boxShadow: c.popShadow()),
                  child: Row(mainAxisSize: MainAxisSize.min, spacing: 6, children: [const Ico(TIcons.arrowDown, size: 14, colour: Colors.white), Text('$_below new', style: context.text(12, weight: 600, colour: Colors.white))]),
                ),
              ),
            ),
          ),
      ]);
    });
  }

  Widget _day(BuildContext context, DateTime at) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Center(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
            decoration: BoxDecoration(color: context.c.surface, borderRadius: BorderRadius.circular(99), boxShadow: chatShadow),
            child: Text(dayLabel(at), style: context.text(11, weight: 600, colour: context.c.muted)),
          ),
        ),
      );

  /// Above the first message shown.
  Widget _start(BuildContext context, ThreadPerson? other) {
    if (_failed && !_loading) return Center(child: Button("Couldn't load older messages. Try again", kind: Btn.soft, small: true, onTap: _loadOlder));
    // Always as tall as the loader while there is more, so nothing jumps when it appears.
    if (widget.thread.hasMore) return SizedBox(height: 64, child: _loading ? const Center(child: Loader(small: true, label: 'Loading older messages')) : null);
    if (other == null) return const SizedBox.shrink();
    return Padding(padding: const EdgeInsets.only(bottom: 16), child: Text('This is the start of your chat with ${other.name}.', textAlign: TextAlign.center, style: context.text(12, colour: context.c.muted)));
  }
}
