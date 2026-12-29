import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../widgets/painted/answer_card.dart';
import '../../widgets/painted/scenes.dart';
import '../../widgets/ui/ui.dart';
import 'words.dart';

/// Hard copy or digital: the first question for a job and a commission. The answer floods with paint first.
class FormChoice extends StatefulWidget {
  const FormChoice(this.words, {super.key, required this.onPick});
  final PostingWords words;
  final ValueChanged<WorkForm> onPick;

  @override
  State<FormChoice> createState() => _FormChoiceState();
}

class _FormChoiceState extends State<FormChoice> {
  WorkForm? _picked;

  Future<void> _pick(WorkForm form) async {
    if (_picked != null) return;
    setState(() => _picked = form);
    if (!MediaQuery.disableAnimationsOf(context)) await Future<void>.delayed(const Duration(milliseconds: 520));
    if (mounted) widget.onPick(form);
  }

  @override
  Widget build(BuildContext context) {
    final wide = context.isWide;
    Widget card(int i, WorkForm form, Scene scene, (int, int) paints) {
      final words = widget.words.forms[form]!;
      return AnswerCard((label: words.label, note: words.note, scene: scene, paints: paints), delay: Duration(milliseconds: 250 + i * 350), picked: _picked == null ? null : _picked == form, onTap: () => _pick(form));
    }

    return Grid(columns: wide ? 2 : 1, gap: wide ? 24 : 16, children: [card(0, WorkForm.hardCopy, Scene.hand, (5, 3)), card(1, WorkForm.digital, Scene.digital, (1, 3))]);
  }
}
