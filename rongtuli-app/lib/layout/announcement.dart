import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/data/json.dart';
import '../core/providers.dart';
import '../core/theme/theme.dart';
import '../widgets/icons.dart';
import '../widgets/ui/button.dart';

final _textProvider = FutureProvider<String?>((ref) async => (await ref.fetch<Json>('/settings'))['announcement'] as String?);

/// Site-wide message set by admins. Dismissing it lasts until the app is opened again.
class Announcement extends ConsumerStatefulWidget {
  const Announcement({super.key});

  @override
  ConsumerState<Announcement> createState() => _AnnouncementState();
}

class _AnnouncementState extends ConsumerState<Announcement> {
  bool _hidden = false;

  @override
  Widget build(BuildContext context) {
    final text = ref.watch(_textProvider).value;
    if (text == null || text.isEmpty || _hidden) return const SizedBox.shrink();
    return Container(
      color: context.c.inkFill,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Row(mainAxisAlignment: MainAxisAlignment.center, spacing: 12, children: [
        Flexible(child: Text(text, textAlign: TextAlign.center, style: context.text(14, colour: Colors.white))),
        IconTap(label: 'Dismiss announcement', onTap: () => setState(() => _hidden = true), pad: 6, child: Ico(TIcons.close, size: 16, colour: Colors.white.withValues(alpha: 0.7))),
      ]),
    );
  }
}
