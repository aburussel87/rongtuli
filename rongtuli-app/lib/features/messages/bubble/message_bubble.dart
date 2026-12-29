import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format.dart';
import '../../../core/theme/theme.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/ui/ui.dart';
import '../../ownership/request_card.dart';
import '../../protect/off_platform_warning.dart';
import '../data/chat_time.dart';
import '../data/models.dart';
import '../widgets.dart';
import 'bubble_files.dart';
import 'message_menu.dart';
import 'message_text.dart';
import 'overlap.dart';

/// What can be done with a message.
class MessageActions {
  const MessageActions({required this.onReply, required this.onMenu, required this.onShowReactions, required this.onJump, required this.onRetry, required this.onDiscard, required this.onOpenPhoto});
  final void Function(Message) onReply, onShowReactions, onRetry, onDiscard;

  /// Opens its options beside where it is on screen. `copy` looks like it, for lifting it above the chat.
  final void Function(Message m, Rect at, MenuMode mode, Widget copy) onMenu;

  /// Scrolls to the message a reply answers.
  final void Function(String id) onJump;
  final void Function(List<Attachment> photos, int index) onOpenPhoto;
}

/// "You replied to Mira", above a reply.
String replyLabel(Message m, String? me) {
  final from = m.sender?.id, to = m.replyTo!;
  final toName = to.senderName == null ? 'Someone' : firstName(to.senderName!);
  if (from == me) return to.senderId == me ? 'You replied to yourself' : 'You replied to $toName';
  final name = m.sender == null ? 'Someone' : firstName(m.sender!.displayName);
  return to.senderId == me ? '$name replied to you' : '$name replied to ${to.senderId == from ? 'their own message' : toName}';
}

/// One message in its row. Phones: hold it for its options, swipe it right to reply. Computers: buttons
/// beside it, and the right mouse button.
class MessageBubble extends StatefulWidget {
  const MessageBubble({super.key, required this.m, required this.chat, required this.others, required this.me, required this.maxWidth, required this.startsRun, required this.endsRun, required this.flash, required this.actions});
  final Message m;
  final String chat;
  final List<ThreadPerson> others;
  final String? me;
  final double maxWidth;

  /// First and last of a block of messages by the same person.
  final bool startsRun, endsRun;

  /// Lit up for a moment, after jumping to it.
  final bool flash;
  final MessageActions actions;

  @override
  State<MessageBubble> createState() => _MessageBubbleState();
}

class _MessageBubbleState extends State<MessageBubble> {
  static const _swipeToReply = 56.0;
  final _box = GlobalKey();
  bool _hover = false;
  double _dx = 0;

  Message get m => widget.m;
  bool get _canAct => !m.deleted && m.stored;

  void _menu(MenuMode mode) {
    final box = _box.currentContext?.findRenderObject() as RenderBox?;
    final page = Navigator.of(context, rootNavigator: true).context.findRenderObject();
    if (box == null) return;
    widget.actions.onMenu(m, box.localToGlobal(Offset.zero, ancestor: page) & box.size, mode, IgnorePointer(child: _content()));
  }

  Widget _content() => _Content(m: m, chat: widget.chat, others: widget.others, me: widget.me, maxWidth: widget.maxWidth, endsRun: widget.endsRun, actions: widget.actions);

  void _drop() {
    if (_dx >= _swipeToReply) widget.actions.onReply(m);
    setState(() => _dx = 0);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final mine = m.sender?.id == widget.me;
    Widget tool(String label, TulioIcon icon, VoidCallback onTap) => IconTap(label: label, pad: 6, onTap: onTap, child: Ico(icon, size: 16, colour: c.muted));
    final tools = [
      tool('More', TIcons.moreVertical, () => _menu(MenuMode.more)),
      tool('Reply', TIcons.reply, () => widget.actions.onReply(m)),
      tool('React', TIcons.smile, () => _menu(MenuMode.react)),
    ];
    final beside = !_canAct || !_hover ? null : Padding(padding: const EdgeInsets.symmetric(horizontal: 4), child: Row(mainAxisSize: MainAxisSize.min, spacing: 2, children: mine ? tools : tools.reversed.toList()));

    Widget row = Stack(alignment: Alignment.centerLeft, children: [
      if (_dx > 0) Padding(padding: const EdgeInsets.only(left: 4), child: Opacity(opacity: (_dx / _swipeToReply).clamp(0, 1), child: Ico(TIcons.reply, size: 16, colour: c.primaryText))),
      Row(mainAxisAlignment: mine ? MainAxisAlignment.end : MainAxisAlignment.start, children: [
        if (mine) ?beside,
        Flexible(
          child: Transform.translate(
            offset: Offset(_dx, 0),
            child: GestureDetector(
              key: _box,
              onSecondaryTap: _canAct ? () => _menu(MenuMode.more) : null,
              child: _content(),
            ),
          ),
        ),
        if (!mine) ?beside,
      ]),
    ]);
    if (_canAct) {
      row = GestureDetector(
        // Fingers only, on touchscreen laptops too; a mouse has the buttons beside the message.
        supportedDevices: const {PointerDeviceKind.touch},
        behavior: HitTestBehavior.translucent,
        onLongPress: () {
          HapticFeedback.mediumImpact();
          _menu(MenuMode.hold);
        },
        onHorizontalDragUpdate: (d) => setState(() => _dx = (_dx + d.delta.dx).clamp(0, 72)),
        onHorizontalDragEnd: (_) => _drop(),
        onHorizontalDragCancel: () => _dx == 0 ? null : setState(() => _dx = 0),
        child: row,
      );
    }
    return MouseRegion(
      onEnter: (e) => e.kind == PointerDeviceKind.mouse ? setState(() => _hover = true) : null,
      onExit: (_) => setState(() => _hover = false),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 700),
        margin: EdgeInsets.only(top: widget.startsRun || m.replyTo != null ? 12 : 2),
        decoration: BoxDecoration(color: c.warnSoft.withValues(alpha: widget.flash ? 1 : 0), borderRadius: BorderRadius.circular(16)),
        child: row,
      ),
    );
  }
}

/// What it answers, its photos, files and text, the time with ticks, and reactions.
class _Content extends StatelessWidget {
  const _Content({required this.m, required this.chat, required this.others, required this.me, required this.maxWidth, required this.endsRun, required this.actions});
  final Message m;
  final String chat;
  final List<ThreadPerson> others;
  final String? me;
  final double maxWidth;
  final bool endsRun;
  final MessageActions actions;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final mine = m.sender?.id == me;
    return ConstrainedBox(
      constraints: BoxConstraints(maxWidth: maxWidth),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: mine ? CrossAxisAlignment.end : CrossAxisAlignment.start, children: [
        if (m.replyTo != null && !m.deleted) ..._answers(context, mine),
        if (m.deleted)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.line)),
            child: Text(mine ? 'You unsent a message' : unsent, style: context.text(14, colour: c.muted).copyWith(fontStyle: FontStyle.italic)),
          )
        else
          _bubble(context, mine),
        if (m.requestId case final id? when !m.deleted) RequestCard(id),
        if (!mine && !m.deleted) ReceivedWarning(m.body),
        if (m.reactions.isNotEmpty && !m.deleted) _reactions(context, mine),
        if (m.sending == Sending.failed)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Wrap(spacing: 12, children: [
              TextLink('Not sent · Tap to retry', size: 11, colour: c.badText, onTap: () => actions.onRetry(m)),
              TextLink('Remove', size: 11, colour: c.muted, onTap: () => actions.onDiscard(m)),
            ]),
          ),
      ]),
    );
  }

  List<Widget> _answers(BuildContext context, bool mine) {
    final c = context.c;
    return [
      Padding(
        padding: EdgeInsets.only(bottom: 2, left: mine ? 0 : 12, right: mine ? 4 : 0),
        child: Row(mainAxisSize: MainAxisSize.min, spacing: 4, children: [
          Ico(TIcons.reply, size: 12, colour: c.muted),
          Flexible(child: Text(replyLabel(m, me), maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(11, colour: c.muted))),
        ]),
      ),
      Overlap(
        by: 10,
        child: Tap(
          label: 'Show the message this replies to: ${m.replyTo!.preview}',
          onTap: () => actions.onJump(m.replyTo!.id),
          child: Container(
            padding: const EdgeInsets.fromLTRB(14, 8, 14, 16),
            decoration: BoxDecoration(color: c.line.withValues(alpha: 0.8), borderRadius: BorderRadius.circular(16)),
            child: Text(m.replyTo!.preview, maxLines: 2, overflow: TextOverflow.ellipsis, style: context.text(12, colour: c.ink2)),
          ),
        ),
      ),
    ];
  }

  Widget _bubble(BuildContext context, bool mine) {
    final c = context.c;
    final soft = mine ? Colors.white.withValues(alpha: 0.75) : c.muted;
    final meta = Row(mainAxisSize: MainAxisSize.min, spacing: 4, children: [
      Text('${m.editedAt == null ? '' : 'Edited · '}${clock(m.createdAt)}', style: context.text(10, colour: soft)),
      if (mine) TickIcon(tickOf(m.createdAt, others, m.sending), colour: soft, seen: const Color(0xFF67E8F9)),
    ]);
    const round = Radius.circular(16), tight = Radius.circular(6);
    final files = m.attachments.isNotEmpty;
    return Opacity(
      opacity: m.sending == Sending.failed ? 0.8 : 1,
      child: Container(
        width: files ? (MediaQuery.sizeOf(context).width >= 640 ? 288 : 256) : null,
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          color: mine ? c.main : c.surface,
          boxShadow: mine ? null : chatShadow,
          borderRadius: BorderRadius.only(
            topLeft: mine || endsRun ? round : tight,
            bottomLeft: mine ? round : tight,
            topRight: !mine || endsRun ? round : tight,
            bottomRight: mine ? tight : round,
          ),
        ),
        child: Stack(children: [
          Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: files ? CrossAxisAlignment.stretch : CrossAxisAlignment.start, children: [
            if (files) BubbleFiles(chat: chat, items: m.attachments, mine: mine, sending: !m.stored, onOpenPhoto: actions.onOpenPhoto),
            if (m.body.isNotEmpty)
              Padding(padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8), child: MessageText(m.body, mine: mine, end: meta))
            else
              Padding(padding: const EdgeInsets.fromLTRB(12, 2, 12, 6), child: Align(alignment: Alignment.centerRight, child: meta)),
          ]),
          if (m.sending == Sending.pending && files)
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              height: 4,
              child: Semantics(
                label: 'Uploading',
                value: '${(m.progress * 100).round()}%',
                child: ColoredBox(color: Colors.white.withValues(alpha: 0.25), child: AnimatedFractionallySizedBox(duration: const Duration(milliseconds: 200), alignment: Alignment.centerLeft, widthFactor: m.progress.clamp(0, 1), child: const ColoredBox(color: Colors.white))),
              ),
            ),
        ]),
      ),
    );
  }

  Widget _reactions(BuildContext context, bool mine) {
    final c = context.c;
    final kinds = {for (final r in m.reactions) r.emoji};
    return Transform.translate(
      offset: const Offset(0, -4),
      child: Padding(
        padding: EdgeInsets.only(left: mine ? 0 : 8, right: mine ? 8 : 0),
        child: Tap(
          label: '${count(m.reactions.length, 'reaction')} ${kinds.join(' ')}: see who reacted',
          onTap: () => actions.onShowReactions(m),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
            decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(99), border: Border.all(color: c.page, width: 2), boxShadow: chatShadow),
            child: Row(mainAxisSize: MainAxisSize.min, spacing: 2, children: [
              for (final e in kinds.take(3)) Text(e, style: context.text(13, height: 1.5)),
              if (m.reactions.length > 1) Text(' ${m.reactions.length}', style: context.text(11, weight: 600, colour: c.muted)),
            ]),
          ),
        ),
      ),
    );
  }
}
