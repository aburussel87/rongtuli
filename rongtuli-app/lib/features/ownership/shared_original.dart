import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/vault/original.dart';
import '../../core/vault/transfer.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/models.dart';
import '../keys/key_gate.dart';

/// For someone the owner lets look at the original.
class SharedOriginal extends ConsumerStatefulWidget {
  const SharedOriginal(this.art, {super.key});
  final ArtworkDetail art;

  @override
  ConsumerState<SharedOriginal> createState() => _SharedOriginalState();
}

class _SharedOriginalState extends ConsumerState<SharedOriginal> with Acting {
  Future<void> _look() async {
    final keys = await requireKeys(context, ref);
    if (keys == null || !mounted) return;
    ({FileFacts facts, Uint8List bytes})? opened;
    var owner = '';
    await act(() async {
      final api = ref.read(apiProvider);
      final o = await api.get<Json>('/artworks/${widget.art.id}/shared-original');
      owner = (o['owner'] as Json)['displayName'] as String;
      final id = o['id'] as String;
      opened = await openShared(keys, id: id, about: o['about'] as String, sealed: o['sealed'] as String, locked: await api.postBytes('/originals/$id/shared-file', const {}));
    });
    if (opened == null || !mounted) return;
    await showModal<void>(
      context,
      title: 'The original',
      wide: true,
      builder: (context) => Stacked(gap: 12, [
        ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.65),
          child: ClipRRect(borderRadius: BorderRadius.circular(16), child: Image.memory(opened!.bytes, cacheWidth: 1600, fit: BoxFit.contain, semanticLabel: widget.art.title)),
        ),
        Text('Shared with you by $owner. You don’t own it, so please don’t copy it or pass it on.', style: context.text(14, colour: context.c.ink2)),
      ]),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 20),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: c.primarySoft.withValues(alpha: 0.6), borderRadius: BorderRadius.circular(16)),
      child: Wrap(alignment: WrapAlignment.spaceBetween, crossAxisAlignment: WrapCrossAlignment.center, spacing: 16, runSpacing: 8, children: [
        Text.rich(TextSpan(children: [
          WidgetSpan(alignment: PlaceholderAlignment.middle, child: Padding(padding: const EdgeInsets.only(right: 8), child: Ico(TIcons.eye, size: 18, colour: c.primaryText))),
          const TextSpan(text: 'The owner lets you see the original.'),
        ]), style: context.text(14, weight: 600, colour: c.ink2)),
        Button('Look at it', small: true, kind: Btn.soft, busy: busy, onTap: _look),
      ]),
    );
  }
}
