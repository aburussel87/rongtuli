import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import 'words.dart';

/// The chosen kind, and what it means for who orders it, or for who makes it.
class FormBar extends ConsumerWidget {
  const FormBar(this.form, {super.key, this.onChange, this.toMake = false});
  final WorkForm form;
  final VoidCallback? onChange;
  final bool toMake;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.c;
    final words = ref.watch(postingProvider).value?.forms[form];
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16)),
      child: Row(spacing: 12, children: [
        Ico(form.icon, size: 20, colour: c.primaryText),
        Expanded(child: Prose('**${form.label}.** ${(toMake ? words?.toMake : words?.means) ?? ''} [Learn more](/learn/${form == WorkForm.digital ? 'ownership' : 'delivery'})', colour: c.ink2)),
        if (onChange != null) Button('Change', small: true, kind: Btn.soft, onTap: onChange),
      ]),
    );
  }
}
