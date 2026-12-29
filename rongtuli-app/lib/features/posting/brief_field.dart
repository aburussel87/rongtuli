import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import '../protect/off_platform_warning.dart';
import 'words.dart';

/// The description, with things to add at a tap, and a line that says how clear it is so far.
class BriefField extends StatefulWidget {
  const BriefField(this.words, {super.key, required this.label, required this.form, required this.text, required this.most, required this.hint});
  final PostingWords words;
  final String label, hint;
  final WorkForm form;
  final TextEditingController text;
  final int most;

  @override
  State<BriefField> createState() => _BriefFieldState();
}

class _BriefFieldState extends State<BriefField> {
  final _focus = FocusNode();

  @override
  void dispose() {
    _focus.dispose();
    super.dispose();
  }

  void _add(String line) {
    final text = widget.text.text.trimRight();
    final next = '$text${text.isEmpty ? '' : '\n'}$line';
    if (next.length > widget.most) return;
    widget.text.value = TextEditingValue(text: next, selection: TextSelection.collapsed(offset: next.length));
    _focus.requestFocus();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Stacked(gap: 12, [
      Field(label: widget.label, child: TextBox(controller: widget.text, focus: _focus, lines: 7, maxLines: 16, maxLength: widget.most, capitals: TextCapitalization.sentences, hint: widget.hint)),
      ListenableBuilder(
        listenable: widget.text,
        builder: (context, _) {
          // How much an artist can do with it: 0, 1 or 2.
          final length = widget.text.text.trim().length;
          final clear = length < 40 ? 0 : (length < 160 ? 1 : 2);
          return Stacked(gap: 12, [
            Row(spacing: 12, children: [
              SizedBox(
                width: 96,
                child: Row(spacing: 4, children: [
                  for (var i = 0; i < 3; i++)
                    Expanded(
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 500),
                        height: 6,
                        decoration: BoxDecoration(color: length > 0 && i <= clear ? c.paints[const [4, 2, 3][clear]] : c.surface2, borderRadius: BorderRadius.circular(3)),
                      ),
                    ),
                ]),
              ),
              Expanded(child: Text(widget.words.clear[clear], style: context.text(12, colour: c.muted))),
            ]),
            Wrap(spacing: 8, runSpacing: 8, children: [for (final t in widget.words.tips[widget.form]!) FilterChoice('+ ${t.name}', on: false, onTap: () => _add(t.line))]),
            OffPlatformWarning(widget.text.text),
          ]);
        },
      ),
    ]);
  }
}
