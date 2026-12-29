import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/painted/arrives.dart';
import '../../widgets/painted/step_trail.dart';
import '../../widgets/ui/ui.dart';

/// One question at a time: the painted trail, the question, and the way back and on. The phone's back button
/// goes a step back too.
class Wizard extends StatefulWidget {
  const Wizard({super.key, required this.steps, required this.at, required this.onStep, required this.title, required this.note, required this.child, this.next, this.onNext, this.busy = false});
  final List<String> steps;
  final int at;
  final ValueChanged<int> onStep;
  final String title, note;
  final Widget child;

  /// Words on the button. Without them the step goes on by itself.
  final String? next;
  final VoidCallback? onNext;
  final bool busy;

  @override
  State<Wizard> createState() => _WizardState();
}

class _WizardState extends State<Wizard> {
  /// The next question starts at its top.
  @override
  void didUpdateWidget(Wizard old) {
    super.didUpdateWidget(old);
    if (old.at == widget.at) return;
    FocusManager.instance.primaryFocus?.unfocus();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) Scrollable.ensureVisible(context, duration: const Duration(milliseconds: 250));
    });
  }

  @override
  Widget build(BuildContext context) {
    final (w, wide) = (widget, context.isWide);
    return PopScope(
      canPop: w.at == 0,
      onPopInvokedWithResult: (gone, _) {
        if (!gone && !w.busy) w.onStep(w.at - 1);
      },
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 768),
          child: Column(children: [
            StepTrail(w.at, steps: w.steps, onGo: w.busy ? null : w.onStep),
            SizedBox(height: wide ? 36 : 28),
            Arrives(key: ValueKey(w.at), children: [
              Semantics(header: true, liveRegion: true, child: Text(w.title, textAlign: TextAlign.center, style: context.title(wide ? 38 : 28))),
              Padding(padding: const EdgeInsets.only(top: 4), child: Underline(width: wide ? 224 : 160)),
              Padding(padding: const EdgeInsets.only(top: 12), child: Text(w.note, textAlign: TextAlign.center, style: context.text(wide ? 16 : 14, colour: context.c.ink2))),
              Padding(padding: const EdgeInsets.only(top: 24), child: SizedBox(width: double.infinity, child: w.child)),
              if (w.at > 0 || w.next != null)
                Padding(
                  padding: const EdgeInsets.only(top: 24),
                  child: Row(spacing: 12, children: [
                    if (w.at > 0) Button('Back', kind: Btn.ghost, height: 48, onTap: w.busy ? null : () => w.onStep(w.at - 1)),
                    if (w.next case final next?) Expanded(child: Button(next, wide: true, height: 48, busy: w.busy, onTap: w.onNext)),
                  ]),
                ),
            ]),
          ]),
        ),
      ),
    );
  }
}
