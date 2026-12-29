import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

const _says = {'CREATED': 'made and locked it', 'TRANSFERRED': 'became the owner', 'RETURNED': 'got it back after a refund'};

/// Everyone who owned the original. Only its artist and its owners see this.
class OwnershipHistory extends ConsumerWidget {
  const OwnershipHistory(this.artworkId, {super.key});
  final String artworkId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.c;
    final owners = ref.watch(ownersProvider(artworkId)).value ?? const [];
    if (owners.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 24),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('Who owned it', style: context.text(14, weight: 700)),
        const SizedBox(height: 8),
        for (final (i, o) in owners.indexed)
          IntrinsicHeight(
            child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 12, children: [
              Column(children: [
                Container(margin: const EdgeInsets.only(top: 5), width: 11, height: 11, decoration: BoxDecoration(color: i == owners.length - 1 ? c.main : c.line, shape: BoxShape.circle)),
                if (i < owners.length - 1) Expanded(child: Container(width: 1, color: c.line)),
              ]),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Wrap(spacing: 4, children: [
                      if (o.to case final who?)
                        TextLink(who.displayName, weight: 600, colour: c.ink, onTap: () => context.open('/@${who.username}'))
                      else
                        Text('A former member', style: context.text(14, weight: 700)),
                      Text(_says[o.event] ?? '', style: context.text(14)),
                    ]),
                    Text(dateText(o.at), style: context.text(12, colour: c.muted)),
                  ]),
                ),
              ),
            ]),
          ),
        Text('Only the artist and the owners see these names.', style: context.text(12, colour: c.muted)),
      ]),
    );
  }
}
