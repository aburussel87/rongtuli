import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import 'pill.dart';
import 'prose.dart';

/// A few words in a coloured box. Understands [Prose]'s links and bold.
class Note extends StatelessWidget {
  const Note(this.text, {super.key, this.tone = Tone.info, this.title, this.icon, this.ink = false});
  final String text;
  final Tone tone;
  final String? title;
  final Widget? icon;

  /// Normal text colour on the coloured box.
  final bool ink;

  @override
  Widget build(BuildContext context) {
    final (fill, words) = tone.of(context.c);
    final colour = ink ? context.c.ink : words;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(color: fill, borderRadius: BorderRadius.circular(16)),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
        ?icon,
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 2, children: [
            if (title != null) Text(title!, style: context.text(14, weight: 700, colour: colour)),
            Prose(text, colour: colour),
          ]),
        ),
      ]),
    );
  }
}
