import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/theme/theme.dart';
import 'button.dart';
import 'field.dart';
import 'layout.dart';
import 'modal.dart';
import 'note.dart';
import 'pill.dart';
import 'prose.dart';
import 'rating_picker.dart';

typedef Answer = ({String text, int rating});

/// Asks once more before doing something, with room for a few words (`hint`) or stars when wanted. It stays
/// open until `run` worked. `under` is shown below the words, and follows them. True: it did.
Future<bool> ask(
  BuildContext context, {
  required String title,
  String? body,
  String? warning,
  required String yes,
  String no = 'Back',
  Btn kind = Btn.primary,
  String? hint,
  int min = 0,
  bool stars = false,
  Widget Function(String text)? under,
  required Future<void> Function(Answer) run,
}) async =>
    await showModal<bool>(context, title: title, builder: (_) => _Ask(body: body, warning: warning, yes: yes, no: no, kind: kind, hint: hint, min: min, stars: stars, under: under, run: run)) ?? false;

class _Ask extends ConsumerStatefulWidget {
  const _Ask({required this.body, required this.warning, required this.yes, required this.no, required this.kind, required this.hint, required this.min, required this.stars, required this.under, required this.run});
  final String? body, warning, hint;
  final String yes, no;
  final Btn kind;

  /// The shortest text it takes. 0: it may stay empty.
  final int min;
  final bool stars;
  final Widget Function(String text)? under;
  final Future<void> Function(Answer) run;

  @override
  ConsumerState<_Ask> createState() => _AskState();
}

class _AskState extends ConsumerState<_Ask> with Acting {
  late final _text = input();
  int _rating = 5;

  Future<void> _go() async {
    final text = _text.text.trim();
    if (wrong([if (text.length < widget.min) text.isEmpty ? 'Write a few words first' : 'Write at least ${widget.min} characters'])) return;
    if (await act(() => widget.run((text: text, rating: _rating))) && mounted) Navigator.of(context).pop(true);
  }

  @override
  Widget build(BuildContext context) => Stacked([
        if (widget.body != null) Prose(widget.body!, colour: context.c.ink2),
        if (widget.warning != null) Note(widget.warning!, tone: Tone.warn),
        if (widget.stars) Align(alignment: Alignment.centerLeft, child: RatingPicker(value: _rating, onChanged: (n) => setState(() => _rating = n))),
        if (widget.hint != null) TextBox(controller: _text, hint: widget.hint, label: widget.hint, lines: 4, maxLines: 8, maxLength: 2000, capitals: TextCapitalization.sentences),
        if (widget.under case final under?) ListenableBuilder(listenable: _text, builder: (_, _) => under(_text.text)),
        Wrap(alignment: WrapAlignment.end, spacing: 8, runSpacing: 8, children: [
          Button(widget.no, kind: Btn.ghost, onTap: () => Navigator.of(context).pop(false)),
          Button(widget.yes, kind: widget.kind, busy: busy, onTap: _go),
        ]),
      ]);
}
