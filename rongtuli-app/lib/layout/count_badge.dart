import 'package:material_ui/material_ui.dart';

import '../core/theme/theme.dart';

/// How many are new, on the corner of an icon.
class CountBadge extends StatelessWidget {
  const CountBadge({super.key, required this.count, required this.child});
  final int count;
  final Widget child;

  @override
  Widget build(BuildContext context) => count == 0
      ? child
      : Stack(clipBehavior: Clip.none, children: [
          child,
          Positioned(
            right: -10,
            top: -10,
            child: Container(
              height: 18,
              constraints: const BoxConstraints(minWidth: 18),
              padding: const EdgeInsets.symmetric(horizontal: 4),
              decoration: BoxDecoration(color: const Color(0xFFE5542D), borderRadius: BorderRadius.circular(9)),
              child: Center(widthFactor: 1, child: Text(count > 9 ? '9+' : '$count', style: context.text(10, weight: 700, colour: Colors.white, height: 1.1))),
            ),
          ),
        ]);
}
