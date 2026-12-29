import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/files.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import 'commission_sidebar.dart' show AddressText;
import 'data.dart';
import 'work_picture.dart';

/// The artist posted a finished hard copy.
class SendForm extends ConsumerStatefulWidget {
  const SendForm(this.c, {super.key, required this.send});
  final CommissionDetail c;
  final Future<void> Function(PickedFile photo, Map<String, String> fields) send;

  @override
  ConsumerState<SendForm> createState() => _SendFormState();
}

class _SendFormState extends ConsumerState<SendForm> with Acting {
  late final _carrier = input(), _tracking = input();
  PickedFile? _photo;

  Future<void> _send() async {
    if (wrong([if (_photo == null) 'Add a photo of the finished piece', need('Sent with', _carrier.text)])) return;
    final tracking = _tracking.text.trim();
    if (await act(() => widget.send(_photo!, {'carrier': _carrier.text.trim(), if (tracking.isNotEmpty) 'trackingNumber': tracking})) && mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Stacked([
      Text('Add a photo of the finished piece, so the buyer sees what is coming. It also helps you if there is ever a case.', style: context.text(14, colour: c.ink2)),
      WorkPicture('Photo of the finished piece', file: _photo, onPick: busy ? null : (f) => setState(() => _photo = f)),
      if (widget.c.shipTo case final to?)
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16)),
          child: Stacked(gap: 4, [Text('Send it to', style: context.text(12, colour: c.muted)), AddressText(to)]),
        ),
      Grid(columns: 2, gap: 12, children: [
        Field(label: 'Sent with', child: TextBox(controller: _carrier, maxLength: 60, hint: 'Sundarban, DHL…', capitals: TextCapitalization.words)),
        Field(label: 'Tracking number', child: TextBox(controller: _tracking, maxLength: 100, hint: 'If there is one', capitals: TextCapitalization.characters)),
      ]),
      Button('I sent it', wide: true, busy: busy, onTap: _send),
    ]);
  }
}
