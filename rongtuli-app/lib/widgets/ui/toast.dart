import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../icons.dart';
import 'avatar.dart';
import 'button.dart';
import 'tap.dart';

/// Where the pop-up messages appear, over everything else.
class ToastLayer extends ConsumerWidget {
  const ToastLayer({super.key, required this.open});
  final void Function(String path) open;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final wide = context.isWide;
    final media = MediaQuery.of(context);
    return Positioned(
      left: wide ? null : 16,
      right: wide ? 24 : 16,
      bottom: (wide ? 24 : 80) + media.padding.bottom + media.viewInsets.bottom,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: wide ? CrossAxisAlignment.end : CrossAxisAlignment.center,
        spacing: 8,
        children: [
          for (final toast in ref.watch(toastsProvider))
            _Rise(
              key: ObjectKey(toast),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 384),
                child: toast.from == null ? _Plain(toast, open) : _Message(toast, toast.from!, open),
              ),
            ),
        ],
      ),
    );
  }
}

class _Rise extends StatelessWidget {
  const _Rise({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder(
        tween: Tween<double>(begin: 0, end: 1),
        duration: const Duration(milliseconds: 180),
        curve: Curves.easeOut,
        builder: (_, v, child) => Opacity(opacity: v, child: Transform.translate(offset: Offset(0, 8 * (1 - v)), child: child)),
        child: child,
      );
}

const _shadow = [BoxShadow(color: Color(0x33000000), blurRadius: 25, offset: Offset(0, 14), spreadRadius: -5)];

class _Plain extends ConsumerWidget {
  const _Plain(this.toast, this.open);
  final Toast toast;
  final void Function(String) open;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.c;
    final box = Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: switch (toast.tone) { ToastTone.good => c.good, ToastTone.bad => c.bad, ToastTone.info => c.inkFill },
        borderRadius: BorderRadius.circular(16),
        boxShadow: _shadow,
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 2, children: [
        Text(toast.text, style: context.text(14, weight: 500, colour: Colors.white, height: 1.35)),
        if (toast.link != null) Text('Open →', style: context.text(12, colour: Colors.white.withValues(alpha: 0.8))),
      ]),
    );
    return Semantics(
      liveRegion: true,
      child: toast.link == null
          ? box
          : Tap(
              onTap: () {
                ref.read(toastsProvider.notifier).dismiss(toast);
                open(toast.link!);
              },
              child: box),
    );
  }
}

/// A new chat message: the sender's photo, name and the start of the message. Tap to open the chat.
class _Message extends ConsumerWidget {
  const _Message(this.toast, this.from, this.open);
  final Toast toast;
  final ToastSender from;
  final void Function(String) open;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.c;
    void close() => ref.read(toastsProvider.notifier).dismiss(toast);
    return Semantics(
      liveRegion: true,
      child: Tap(
        onTap: toast.link == null
            ? null
            : () {
                close();
                open(toast.link!);
              },
        child: Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.line), boxShadow: _shadow),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
            Avatar(name: from.displayName, username: from.username, url: from.avatarUrl, size: 44),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 2, children: [
                Row(spacing: 8, children: [
                  Flexible(child: Text(from.displayName, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, weight: 700))),
                  Text('now', style: context.text(12, colour: c.muted)),
                ]),
                Text(toast.text, maxLines: 2, overflow: TextOverflow.ellipsis, style: context.text(14, colour: c.ink2, height: 1.35)),
              ]),
            ),
            IconTap(label: 'Dismiss', onTap: close, pad: 6, child: Ico(TIcons.close, size: 16, colour: c.muted)),
          ]),
        ),
      ),
    );
  }
}
