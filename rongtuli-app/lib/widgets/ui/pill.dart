import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';

enum Tone {
  good,
  warn,
  bad,
  info,
  muted,
  dark;

  (Color, Color) of(TulioColours c) => switch (this) {
        good => (c.goodSoft, c.goodText),
        warn => (c.warnSoft, c.warnText),
        bad => (c.badSoft, c.badText),
        info => (c.primarySoft, c.primaryText),
        muted => (c.surface2, c.muted),
        dark => (c.inkFill, Colors.white),
      };
}

class Pill extends StatelessWidget {
  const Pill(this.label, {super.key, this.tone = Tone.muted, this.fill, this.colour});
  final String label;
  final Tone tone;
  final Color? fill, colour;

  @override
  Widget build(BuildContext context) {
    final (back, text) = tone.of(context.c);
    return Container(
      height: 28,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(color: fill ?? back, borderRadius: BorderRadius.circular(99)),
      child: Center(widthFactor: 1, child: Text(label, maxLines: 1, style: context.text(12, weight: 600, colour: colour ?? text, height: 1.2))),
    );
  }
}
