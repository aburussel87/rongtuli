import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/button.dart';
import '../auth/gate.dart';
import 'data.dart';

class SaveButton extends ConsumerStatefulWidget {
  const SaveButton({super.key, required this.id, required this.saved});
  final String id;
  final bool saved;

  @override
  ConsumerState<SaveButton> createState() => _SaveButtonState();
}

class _SaveButtonState extends ConsumerState<SaveButton> {
  late bool _on = widget.saved;

  @override
  void didUpdateWidget(SaveButton old) {
    super.didUpdateWidget(old);
    if (old.saved != widget.saved) _on = widget.saved;
  }

  Future<void> _toggle() async {
    final next = !_on;
    final toasts = ref.read(toastsProvider.notifier);
    setState(() => _on = next);
    try {
      await ref.read(apiProvider).send<Object?>(next ? 'POST' : 'DELETE', '/artworks/${widget.id}/save');
      if (mounted) ref.read(savedVersion.notifier).changed();
      toasts.show(next ? 'Saved to your collection' : 'Removed from saved', link: next ? '/saved' : null);
    } catch (e) {
      if (mounted) setState(() => _on = !next);
      toasts.bad(e);
    }
  }

  @override
  Widget build(BuildContext context) => IconTap(
        label: _on ? 'Remove from saved' : 'Save',
        selected: _on,
        pad: 6,
        onTap: () => requireLogin(context, ref, _toggle),
        child: Ico(TIcons.bookmark, size: 22, filled: _on, colour: _on ? context.c.primaryText : context.c.ink),
      );
}
