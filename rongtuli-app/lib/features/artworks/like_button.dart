import 'dart:math' as math;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/button.dart';
import '../auth/gate.dart';

class LikeButton extends ConsumerStatefulWidget {
  const LikeButton({super.key, required this.id, required this.liked, required this.count, this.onChanged});
  final String id;
  final bool liked;
  final int count;
  final ValueChanged<int>? onChanged;

  @override
  ConsumerState<LikeButton> createState() => _LikeButtonState();
}

class _LikeButtonState extends ConsumerState<LikeButton> with SingleTickerProviderStateMixin {
  late bool _on = widget.liked;
  late int _count = widget.count;
  late final _burst = AnimationController(vsync: this, duration: const Duration(milliseconds: 600), value: 1);

  @override
  void didUpdateWidget(LikeButton old) {
    super.didUpdateWidget(old);
    if (old.liked == widget.liked && old.count == widget.count) return;
    _on = widget.liked;
    _count = widget.count;
  }

  @override
  void dispose() {
    _burst.dispose();
    super.dispose();
  }

  void _set(bool on, int count) {
    if (!mounted) return;
    setState(() {
      _on = on;
      _count = count;
    });
    widget.onChanged?.call(count);
  }

  Future<void> _toggle() async {
    final (was, before, next) = (_on, _count, !_on);
    if (next) _burst.forward(from: 0);
    _set(next, before + (next ? 1 : -1));
    try {
      final r = await ref.read(apiProvider).send<Json>(next ? 'POST' : 'DELETE', '/artworks/${widget.id}/like');
      _set(r['liked'] as bool, r['likeCount'] as int);
    } catch (e) {
      _set(was, before);
      if (mounted) ref.read(toastsProvider.notifier).bad(e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final paints = context.c.paints;
    final drops = [heartRed, paints[4], paints[0], paints[3], paints[1], paints[2], const Color(0xFF1F8FFF)];
    return IconTap(
      label: _on ? 'Unlike' : 'Like',
      selected: _on,
      pad: 6,
      onTap: () => requireLogin(context, ref, _toggle),
      child: AnimatedBuilder(
        animation: _burst,
        builder: (context, child) {
          final t = Curves.easeOutCubic.transform(_burst.value);
          return Stack(alignment: Alignment.center, clipBehavior: Clip.none, children: [
            Transform.scale(scale: _burst.isAnimating ? _beat(_burst.value) : 1, child: child),
            // Drops of paint fly off a new like.
            if (_burst.isAnimating)
              for (final (i, drop) in drops.indexed)
                Transform.translate(
                  offset: Offset.fromDirection(i * 2 * math.pi / drops.length - math.pi / 2, 8 + 18 * t),
                  child: Transform.scale(scale: 1.3 * (1 - t), child: Container(width: 6, height: 6, decoration: BoxDecoration(shape: BoxShape.circle, color: drop))),
                ),
          ]);
        },
        child: Ico(TIcons.heart, size: 22, filled: _on, colour: _on ? heartRed : context.c.ink),
      ),
    );
  }

  static double _beat(double t) => switch (t) {
        < 0.22 => 1 - 0.3 * t / 0.22,
        < 0.45 => 0.7 + 0.58 * (t - 0.22) / 0.23,
        < 0.75 => 1.28 - 0.28 * (t - 0.45) / 0.3,
        _ => 1,
      };
}
