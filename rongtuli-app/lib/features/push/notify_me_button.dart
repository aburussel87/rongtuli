import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/push/push.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import 'push_action.dart';

/// "Notify me" in the header in browsers, on every page until this device has notifications on. The
/// installed app has no need for it: it asks by itself after signing in.
class NotifyMeButton extends ConsumerStatefulWidget {
  const NotifyMeButton({super.key});

  @override
  ConsumerState<NotifyMeButton> createState() => _NotifyMeButtonState();
}

class _NotifyMeButtonState extends ConsumerState<NotifyMeButton> with SingleTickerProviderStateMixin {
  late final _ping = AnimationController(vsync: this, duration: const Duration(seconds: 1));
  bool _busy = false;

  @override
  void dispose() {
    _ping.dispose();
    super.dispose();
  }

  Future<void> _press() async {
    setState(() => _busy = true);
    await turnOnPush(context, ref);
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(pushProvider);
    final show = kIsWeb && (state == PushState.off || state == PushState.blocked);
    show && !MediaQuery.disableAnimationsOf(context) ? _ping.repeat() : _ping.stop();
    if (!show) return const SizedBox.shrink();
    final c = context.c;
    final small = MediaQuery.sizeOf(context).width < 390;
    return Stack(clipBehavior: Clip.none, children: [
      Tap(
        label: 'Notify me',
        radius: 99,
        onTap: _busy ? null : _press,
        builder: (context, hover, _) {
          final colour = hover ? Colors.white : c.primaryText;
          return AnimatedContainer(
            duration: const Duration(milliseconds: 150),
            padding: small ? const EdgeInsets.all(8) : const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
            decoration: BoxDecoration(color: hover ? c.main : c.primarySoft, borderRadius: BorderRadius.circular(99), border: Border.all(color: c.main.withValues(alpha: 0.2))),
            child: Row(mainAxisSize: MainAxisSize.min, spacing: 6, children: [
              if (_busy) Spinner(colour: colour) else if (small) Ico(TIcons.bellPlus, size: 16, colour: colour),
              if (!small) Text('Notify me', style: context.text(12, weight: 700, colour: colour)),
            ]),
          );
        },
        child: const SizedBox(),
      ),
      Positioned(
        right: -2,
        top: -2,
        child: IgnorePointer(
          child: SizedBox.square(
            dimension: 10,
            child: Stack(children: [
              FadeTransition(opacity: Tween(begin: 0.6, end: 0.0).animate(_ping), child: ScaleTransition(scale: Tween(begin: 1.0, end: 2.0).animate(_ping), child: _dot(c.main))),
              _dot(c.main),
            ]),
          ),
        ),
      ),
    ]);
  }

  Widget _dot(Color colour) => DecoratedBox(decoration: BoxDecoration(color: colour, shape: BoxShape.circle), child: const SizedBox.square(dimension: 10));
}
