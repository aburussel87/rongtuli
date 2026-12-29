import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import 'address_form.dart';
import 'data.dart';

/// Shows the address, and opens the dialog to choose it.
class AddressButton extends StatelessWidget {
  const AddressButton({super.key, required this.title, required this.note, required this.empty, required this.place, this.oldText = '', required this.onSaved});
  final String title, note, empty;
  final Place? place;

  /// From before addresses were chosen in steps.
  final String oldText;
  final ValueChanged<Place> onSaved;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final lines = place?.lines ?? [if (oldText.isNotEmpty) oldText];
    return Tap(
      label: lines.isEmpty ? empty : '$title: ${lines.join(', ')}. Change',
      radius: 16,
      onTap: () async {
        final chosen = await askAddress(context, title: title, note: note, place: place);
        if (chosen != null) onSaved(chosen);
      },
      child: ExcludeSemantics(
        child: Container(
          constraints: const BoxConstraints(minHeight: 44),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.ink.withValues(alpha: 0.07))),
          child: Row(spacing: 12, children: [
            Ico(TIcons.mapPin, size: 18, colour: c.primaryText),
            Expanded(
              child: lines.isEmpty
                  ? Text(empty, style: context.text(15, colour: c.muted))
                  : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      for (final (i, line) in lines.indexed) Text(line, style: i == 0 ? context.text(15) : context.text(12, colour: c.muted)),
                    ]),
            ),
            if (lines.isNotEmpty) Text('Change', style: context.text(12, weight: 600, colour: c.primaryText)),
          ]),
        ),
      ),
    );
  }
}
