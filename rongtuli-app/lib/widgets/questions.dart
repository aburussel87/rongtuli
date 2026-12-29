import 'package:material_ui/material_ui.dart';

import '../core/theme/theme.dart';
import 'icons.dart';
import 'ui/ui.dart';

/// Questions that open to show their answer.
class Questions extends StatelessWidget {
  const Questions(this.items, {super.key});
  final List<(String, String)> items;

  @override
  Widget build(BuildContext context) => Stacked(gap: 12, [for (final (question, answer) in items) _Answer(question, answer)]);
}

class _Answer extends StatefulWidget {
  const _Answer(this.question, this.answer);
  final String question, answer;

  @override
  State<_Answer> createState() => _AnswerState();
}

class _AnswerState extends State<_Answer> {
  bool _open = false;

  @override
  Widget build(BuildContext context) => TulioCard(
        padding: EdgeInsets.zero,
        child: Stacked(gap: 0, [
          Semantics(
            expanded: _open,
            child: Tap(
              radius: cardRadius,
              onTap: () => setState(() => _open = !_open),
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Row(spacing: 12, children: [
                  Expanded(child: Text(widget.question, style: context.text(16, weight: 700))),
                  AnimatedRotation(turns: _open ? 0.125 : 0, duration: const Duration(milliseconds: 150), child: Ico(TIcons.plus, size: 16, colour: context.c.muted)),
                ]),
              ),
            ),
          ),
          if (_open) Padding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 20), child: Prose(widget.answer, size: 16, colour: context.c.ink2)),
        ]),
      );
}
