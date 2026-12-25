import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../core/format.dart';
import '../../core/theme/theme.dart';

/// "Rafi is typing", "Rafi and Mina are typing", or "Several people are typing".
String typingText(List<String> people) {
  final names = people.map(firstName).toList();
  if (names.length > 3) return 'Several people are typing';
  return names.length == 1 ? '${names[0]} is typing' : '${names.sublist(0, names.length - 1).join(', ')} and ${names.last} are typing';
}

/// Three bouncing dots.
class TypingDots extends StatefulWidget {
  const TypingDots({super.key});

  @override
  State<TypingDots> createState() => _TypingDotsState();
}

class _TypingDotsState extends State<TypingDots> with SingleTickerProviderStateMixin {
  late final _beat = AnimationController(vsync: this, duration: const Duration(milliseconds: 1000))..repeat();

  @override
  void dispose() {
    _beat.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
        child: AnimatedBuilder(
          animation: _beat,
          builder: (context, _) => Row(mainAxisSize: MainAxisSize.min, spacing: 4, children: [
            for (var i = 0; i < 3; i++)
              Transform.translate(
                offset: Offset(0, -4 * math.max(0, math.sin((_beat.value - i * 0.15) * 2 * math.pi))),
                child: Container(width: 6, height: 6, decoration: BoxDecoration(shape: BoxShape.circle, color: context.c.muted)),
              ),
          ]),
        ),
      );
}
