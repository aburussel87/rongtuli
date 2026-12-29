import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import '../posting/days.dart';
import '../posting/words.dart';
import '../protect/off_platform_warning.dart';
import 'data.dart';

/// The artist asks for more days, or the buyer simply gives them.
class MoreTimeForm extends ConsumerStatefulWidget {
  const MoreTimeForm(this.c, {super.key, required this.send});
  final CommissionDetail c;
  final Future<void> Function(Json) send;

  @override
  ConsumerState<MoreTimeForm> createState() => _MoreTimeFormState();
}

class _MoreTimeFormState extends ConsumerState<MoreTimeForm> with Acting {
  late final _days = input('3'), _why = input();
  bool get _asks => widget.c.isArtist;
  int get _n => int.tryParse(_days.text) ?? 0;

  Future<void> _send() async {
    if (wrong([if (_n < 1 || _n > 60) 'Choose from 1 to 60 days', if (_asks) need('Why?', _why.text, min: 3)])) return;
    if (await act(() => widget.send({'days': _n, if (_asks) 'reason': _why.text.trim()})) && mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final (c, ink) = (widget.c, context.c);
    final due = c.workDue!;
    // What is already over doesn't count: the new days start today.
    final until = daysAfter(daysTo(due) < 0 ? DateTime.now() : due, _n);
    return Stacked([
      Field(
        group: true,
        label: 'How many more days?',
        child: Wrap(spacing: 8, runSpacing: 8, crossAxisAlignment: WrapCrossAlignment.center, children: [
          for (final n in const [2, 3, 5, 7, 14]) FilterChoice('$n', on: _n == n, onTap: () => setState(() => _days.text = '$n')),
          SizedBox(
            width: 80,
            child: TextBox(controller: _days, label: 'Days', keyboard: TextInputType.number, format: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(2)], onChanged: (_) => setState(() {})),
          ),
        ]),
      ),
      if (_n > 0 && _n <= 60)
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          decoration: BoxDecoration(color: ink.surface2, borderRadius: BorderRadius.circular(16)),
          child: Prose('${c.form == WorkForm.hardCopy ? 'Sent' : 'Finished'} by **${dateText(until)}**${c.deliveryDays > 0 ? ', there by **${dateText(daysAfter(until, c.deliveryDays))}**' : ''}.'),
        ),
      if (_asks) ...[
        Field(label: 'Why?', child: TextBox(controller: _why, lines: 3, maxLines: 6, maxLength: 500, capitals: TextCapitalization.sentences, hint: 'e.g. The paint needs longer to dry than I expected')),
        ListenableBuilder(listenable: _why, builder: (_, _) => OffPlatformWarning(_why.text)),
        Text('The buyer can say no. Then the date stays, and if you are not finished by then the buyer can get the money back. You can ask up to 3 times.', style: context.text(12, colour: ink.muted)),
      ],
      Button(_asks ? 'Ask the buyer' : 'Give ${count(_n, 'more day')}', wide: true, busy: busy, onTap: _send),
    ]);
  }
}
