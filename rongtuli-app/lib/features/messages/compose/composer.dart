import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/files.dart';
import '../../../core/live/typing_signal.dart';
import '../../../core/session.dart';
import '../../../core/theme/screen.dart';
import '../../../core/theme/theme.dart';
import '../../../core/toasts.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/ui/ui.dart';
import '../data/models.dart';
import '../data/outbox.dart';
import '../data/thread.dart';
import '../../protect/off_platform_warning.dart';
import 'pick_files.dart';
import 'picked_files.dart';

/// What was being written in each chat, for as long as the app is open.
final _draftsProvider = Provider((ref) {
  ref.watch(memberIdProvider);
  return <String, String>{};
});

/// The message box.
class Composer extends ConsumerStatefulWidget {
  const Composer(this.chat, {super.key, required this.replyTo, required this.editing, required this.onReplyDone, required this.onEditDone});
  final String chat;
  final Message? replyTo;

  /// My message being edited: its text is in the box, and sending saves the change.
  final Message? editing;
  final VoidCallback onReplyDone, onEditDone;

  @override
  ConsumerState<Composer> createState() => ComposerState();
}

class ComposerState extends ConsumerState<Composer> {
  late final Map<String, String> _drafts = ref.read(_draftsProvider);
  late final _text = TextEditingController(text: _drafts[widget.chat]);
  late final _typing = TypingSignal(ref, {'conversationId': widget.chat});
  late final _focus = FocusNode(onKeyEvent: _onKey);
  List<PickedFile> _files = const [];

  /// The draft waits here while a message is being edited, and comes back afterwards.
  String? _stash;

  @override
  void initState() {
    super.initState();
    _text.addListener(_onText);
    _focus.addListener(() => _focus.hasFocus ? null : _typing.stop());
  }

  @override
  void didUpdateWidget(Composer oldWidget) {
    super.didUpdateWidget(oldWidget);
    final editing = widget.editing;
    if (editing == oldWidget.editing) return;
    if (editing == null) {
      _put(_stash ?? '');
      _stash = null;
    } else {
      _stash ??= _text.text;
      _put(editing.body);
      focus();
    }
  }

  @override
  void dispose() {
    _typing.dispose();
    _text.dispose();
    _focus.dispose();
    super.dispose();
  }

  void focus() => _focus.requestFocus();

  void _put(String text) => _text.value = TextEditingValue(text: text, selection: TextSelection.collapsed(offset: text.length));

  void _onText() {
    if (_stash == null && widget.editing == null) _drafts[widget.chat] = _text.text;
    setState(() {});
  }

  KeyEventResult _onKey(FocusNode _, KeyEvent e) {
    if (e is! KeyDownEvent) return KeyEventResult.ignored;
    if (e.logicalKey == LogicalKeyboardKey.escape && (widget.editing != null || widget.replyTo != null)) {
      widget.editing != null ? widget.onEditDone() : widget.onReplyDone();
      return KeyEventResult.handled;
    }
    // While a word is being composed (Bangla…), Enter picks it. On a phone it starts a new line.
    final composing = _text.value.composing.isValid && !_text.value.composing.isCollapsed;
    if (e.logicalKey == LogicalKeyboardKey.enter && !HardwareKeyboard.instance.isShiftPressed && !composing && !isTouch) {
      _submit();
      return KeyEventResult.handled;
    }
    return KeyEventResult.ignored;
  }

  bool get _canSend => ref.read(meProvider) != null && (_text.text.trim().isNotEmpty || (widget.editing == null && _files.isNotEmpty));

  Future<void> _attach() async {
    final toasts = ref.read(toastsProvider.notifier);
    try {
      final picked = await pickFiles(context);
      if (!mounted) return;
      if (picked.tooBig != null) toasts.bad('“${picked.tooBig}” is larger than $maxFileMb MB');
      final all = [..._files, ...picked.files];
      if (all.length > maxFiles) toasts.bad('You can send $maxFiles files at a time');
      setState(() => _files = [...all.take(maxFiles)]);
    } catch (_) {
      toasts.bad('That file couldn’t be opened');
    }
  }

  Future<void> _submit() async {
    if (!_canSend) return;
    _typing.stop();
    final body = _text.text.trim();
    final toasts = ref.read(toastsProvider.notifier);
    final thread = ref.read(threadProvider(widget.chat).notifier);
    try {
      if (widget.editing case final m?) {
        widget.onEditDone();
        if (body != m.body) await thread.saveEdit(m, body);
        return;
      }
      final to = widget.replyTo;
      final quote = to == null ? null : (id: to.id, senderId: to.sender?.id, senderName: to.sender?.displayName, preview: to.preview.length > 140 ? to.preview.substring(0, 140) : to.preview);
      final m = ref.read(outboxProvider).draft(ref.read(meProvider)!, body, _files, quote);
      setState(() => _files = const []);
      _put('');
      widget.onReplyDone();
      await thread.send(m);
    } catch (e) {
      toasts.bad(e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final me = ref.watch(memberIdProvider);
    final editing = widget.editing, to = widget.replyTo;
    final size = isTouch ? 16.0 : 14.0;
    OutlineInputBorder border(Color colour) => OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide(color: colour));
    return Container(
      padding: EdgeInsets.fromLTRB(context.isWide ? 12 : 8, 8, context.isWide ? 12 : 8, 8 + (context.isMedium ? 0 : MediaQuery.paddingOf(context).bottom)),
      decoration: BoxDecoration(color: c.surface, border: Border(top: BorderSide(color: c.line))),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        if (editing != null)
          _about(TIcons.pencil, c.warnText, c.warnSoft, 'Editing message', editing.preview, 'Cancel editing', widget.onEditDone)
        else if (to != null)
          _about(TIcons.reply, c.primaryText, c.surface2, 'Replying to ${to.sender?.id == me ? 'yourself' : to.sender?.displayName ?? 'a message'}', to.preview, 'Cancel reply', widget.onReplyDone),
        if (editing == null) PickedFiles(_files, onRemove: (i) => setState(() => _files = [..._files]..removeAt(i))),
        OffPlatformWarning(_text.text),
        Row(crossAxisAlignment: CrossAxisAlignment.end, spacing: 6, children: [
          Opacity(opacity: editing == null ? 1 : 0.4, child: IconTap(label: 'Add photos or files', pad: 11.5, onTap: editing == null ? _attach : null, child: Ico(TIcons.attach, size: 21, colour: c.muted))),
          Expanded(
            child: Semantics(
              label: 'Message',
              child: TextField(
                controller: _text,
                focusNode: _focus,
                onChanged: _typing.note,
                // Pressing send keeps the keyboard.
                onTapOutside: (_) {},
                minLines: 1,
                maxLines: 6,
                maxLength: 4000,
                keyboardType: TextInputType.multiline,
                textCapitalization: TextCapitalization.sentences,
                style: context.text(size),
                decoration: InputDecoration(
                  hintText: 'Message…',
                  hintStyle: context.text(size, colour: c.muted.withValues(alpha: 0.8)),
                  counterText: '',
                  isDense: true,
                  filled: true,
                  fillColor: c.page,
                  hoverColor: Colors.transparent,
                  contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: (44 - size * 1.45) / 2),
                  enabledBorder: border(c.line),
                  focusedBorder: border(c.main),
                ),
              ),
            ),
          ),
          Opacity(
            opacity: _canSend ? 1 : 0.4,
            child: Tap(
              label: editing == null ? 'Send' : 'Save changes',
              shrink: 0.92,
              radius: 99,
              onTap: _canSend ? _submit : null,
              child: Container(width: 44, height: 44, alignment: Alignment.center, decoration: BoxDecoration(shape: BoxShape.circle, color: c.main), child: Ico(editing == null ? TIcons.paperPlane : TIcons.check, colour: Colors.white)),
            ),
          ),
        ]),
      ]),
    );
  }

  /// What the message box is for right now, above it.
  Widget _about(TulioIcon icon, Color colour, Color fill, String title, String text, String cancel, VoidCallback onCancel) => Container(
        margin: const EdgeInsets.only(bottom: 8),
        padding: const EdgeInsets.fromLTRB(12, 6, 4, 6),
        decoration: BoxDecoration(color: fill, borderRadius: BorderRadius.circular(12)),
        child: Row(spacing: 8, children: [
          Ico(icon, size: 16, colour: colour),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: context.text(12, weight: 600)),
              Text(text, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: context.c.muted)),
            ]),
          ),
          IconTap(label: cancel, onTap: onCancel, child: Ico(TIcons.close, size: 16, colour: context.c.muted)),
        ]),
      );
}
