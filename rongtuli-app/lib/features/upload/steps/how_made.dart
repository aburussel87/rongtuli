import 'package:material_ui/material_ui.dart';

import '../../../core/site_settings.dart';
import '../../../core/theme/screen.dart';
import '../../../core/theme/theme.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/painted/answer_card.dart';
import '../../../widgets/painted/arrives.dart';
import '../../../widgets/painted/scenes.dart';
import '../../../widgets/painted/step_trail.dart';
import '../../../widgets/ui/ui.dart';
import '../draft.dart';
import 'check_words.dart';

typedef _Question = ({String title, String note, PaintedAnswer yes, PaintedAnswer no});

const _Question _hand = (
  title: 'Did you make it by hand?',
  note: 'With paint, a brush, a pencil, clay or anything else physical.',
  yes: (label: 'Yes, by hand', note: 'It exists as a real piece', scene: Scene.hand, paints: (5, 3)),
  no: (label: 'No, it’s digital', note: 'Made on a computer, tablet or phone', scene: Scene.digital, paints: (1, 3)),
);
const _Question _ai = (
  title: 'Is it AI-generated?',
  note: 'Answer yes if AI made all of it or any part of it.',
  yes: (label: 'Yes, it’s AI-generated', note: 'Labelled “AI-generated”, and public right away', scene: Scene.ai, paints: (2, 5)),
  no: (label: 'No, I made it myself', note: '', scene: Scene.mine, paints: (1, 4)),
);

/// The first steps of an upload: by hand or digital, and for digital work whether AI made it.
class HowMade extends StatefulWidget {
  const HowMade({super.key, required this.check, required this.onDone, this.onCancel});

  /// What happens after "no".
  final ArtworkCheck check;
  final void Function({required bool byHand, required bool ai}) onDone;
  final VoidCallback? onCancel;

  @override
  State<HowMade> createState() => _HowMadeState();
}

class _HowMadeState extends State<HowMade> {
  bool _digital = false;
  PaintedAnswer? _picked;

  /// The answer floods with paint first.
  Future<void> _pick(PaintedAnswer a, {required bool yes}) async {
    if (_picked != null) return;
    setState(() => _picked = a);
    if (!MediaQuery.disableAnimationsOf(context)) await Future<void>.delayed(const Duration(milliseconds: 520));
    if (!mounted) return;
    if (_digital || yes) {
      widget.onDone(byHand: !_digital, ai: _digital && yes);
    } else {
      setState(() {
        _digital = true;
        _picked = null;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final (c, wide, q) = (context.c, context.isWide, _digital ? _ai : _hand);
    final back = _digital ? () => setState(() => _digital = false) : widget.onCancel;
    Widget card(PaintedAnswer a, int i) => AnswerCard(a.note.isEmpty ? (label: a.label, note: widget.check.answer, scene: a.scene, paints: a.paints) : a, delay: Duration(milliseconds: 250 + i * 350), picked: _picked == null ? null : _picked == a, onTap: () => _pick(a, yes: i == 0));
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 768),
        child: Column(children: [
          StepTrail(_digital ? 1 : 0),
          SizedBox(height: wide ? 40 : 28),
          Arrives(
            key: ValueKey(q.title),
            children: [
              Semantics(header: true, liveRegion: true, child: Text(q.title, textAlign: TextAlign.center, style: context.title(wide ? 42 : 28))),
              Padding(padding: const EdgeInsets.only(top: 4), child: Underline(width: wide ? 224 : 160)),
              Padding(padding: const EdgeInsets.only(top: 12), child: Text(q.note, textAlign: TextAlign.center, style: context.text(wide ? 16 : 14, colour: c.ink2))),
              Padding(padding: const EdgeInsets.only(top: 24), child: Grid(columns: wide ? 2 : 1, gap: wide ? 24 : 16, children: [card(q.yes, 0), card(q.no, 1)])),
              if (_digital)
                Padding(padding: const EdgeInsets.only(top: 24), child: Note(widget.check.warning, tone: Tone.warn, icon: Ico(TIcons.alert, colour: c.warnText))),
              Padding(
                padding: const EdgeInsets.only(top: 24),
                child: Wrap(alignment: WrapAlignment.center, crossAxisAlignment: WrapCrossAlignment.center, spacing: 16, children: [
                  if (back != null) Button(_digital ? 'Back' : 'Keep my answer', small: true, kind: Btn.ghost, onTap: _picked == null ? back : null),
                  const Prose('[AI policy](/legal/ai)'),
                ]),
              ),
            ],
          ),
        ]),
      ),
    );
  }
}

/// The answer, above the form, and what it means for publishing.
class OriginBar extends StatelessWidget {
  const OriginBar(this.d, {super.key, required this.check, required this.onChange});
  final ArtworkDraft d;
  final ArtworkCheck check;
  final VoidCallback onChange;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final waits = check == ArtworkCheck.auto ? (d.checked ? 'New pictures can be checked again.' : '') : check.bar;
    final (icon, title, note) = d.byHand
        ? (TIcons.brush, 'Made by hand', waits)
        : d.ai
            ? (TIcons.tag, 'Digital, AI-generated', 'It gets an “AI-generated” label.')
            : (TIcons.shield, 'Digital, made by you', waits);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16)),
      child: Row(spacing: 12, children: [
        Ico(icon, colour: c.primaryText),
        Expanded(child: Prose('**$title.** $note', colour: c.ink2)),
        Button('Change', small: true, kind: Btn.soft, onTap: onChange),
      ]),
    );
  }
}
