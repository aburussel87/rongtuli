import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/files.dart';
import '../../core/providers.dart';
import '../../core/save_file.dart';
import '../../core/theme/theme.dart';
import '../../core/vault/account_keys.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../keys/ask_artwork_key.dart';
import '../keys/key_gate.dart';
import '../keys/original_access.dart';
import '../keys/words.dart';
import '../keys/written_key_card.dart';

/// For the owner of a locked original: open it on this device, keep the file, or write its key down again. `id`: the
/// artwork or the commission. `more`: other buttons.
class OriginalTools extends ConsumerStatefulWidget {
  const OriginalTools(this.id, {super.key, required this.title, this.more = const []});
  final String id, title;
  final List<Widget> more;

  @override
  ConsumerState<OriginalTools> createState() => _OriginalToolsState();
}

class _OriginalToolsState extends ConsumerState<OriginalTools> with Acting {
  Future<OpenedOriginal?> _get(AccountKeys keys, String what) async {
    OpenedOriginal? opened;
    await act(what: what, () async => opened = await withArtworkKey(context, 'Open the original', (typed) => fetchOriginal(ref.read(apiProvider), widget.id, keys, typed: typed)));
    return opened;
  }

  Future<void> _open({required bool file}) async {
    final keys = await requireKeys(context, ref);
    if (keys == null || !mounted) return;
    final opened = await _get(keys, file ? 'file' : 'key');
    if (opened == null || !mounted) return;
    await (file
        ? showModal<void>(context, title: 'Your original', wide: true, builder: (_) => _File(opened, title: widget.title))
        : showModal<void>(context, title: 'The key to your original', builder: (context) => WrittenKeyCard(opened.written, file: artworkFile(widget.title), done: 'Done', onDone: () => Navigator.of(context).pop())));
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: c.goodSoft.withValues(alpha: 0.6), borderRadius: BorderRadius.circular(16)),
      child: Wrap(alignment: WrapAlignment.spaceBetween, crossAxisAlignment: WrapCrossAlignment.center, spacing: 16, runSpacing: 8, children: [
        Text.rich(TextSpan(children: [
          WidgetSpan(alignment: PlaceholderAlignment.middle, child: Padding(padding: const EdgeInsets.only(right: 8), child: Ico(TIcons.lock, size: 18, colour: c.goodText))),
          const TextSpan(text: 'You own the original. It is locked with your key.'),
        ]), style: context.text(14, weight: 600, colour: c.ink2)),
        Wrap(spacing: 8, runSpacing: 8, children: [
          Button('Open it', small: true, kind: Btn.soft, busy: doing('file'), onTap: busy ? null : () => _open(file: true)),
          Button('Its key', small: true, kind: Btn.ghost, icon: const Ico(TIcons.keyIcon, size: 16), busy: doing('key'), onTap: busy ? null : () => _open(file: false)),
          ...widget.more,
        ]),
      ]),
    );
  }
}

class _File extends ConsumerWidget {
  const _File(this.opened, {required this.title});
  final OpenedOriginal opened;
  final String title;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final facts = opened.facts;
    return Stacked(gap: 14, [
      ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.6),
        child: ClipRRect(borderRadius: BorderRadius.circular(16), child: Image.memory(opened.bytes, cacheWidth: 1600, fit: BoxFit.contain, semanticLabel: title)),
      ),
      Prose('**${facts.name}** · ${fileSize(facts.size)} · opened on this device, and exactly the file that was locked', colour: context.c.ink2),
      Button('Save the file', wide: true, icon: const Ico(TIcons.download, size: 18), onTap: () => keepBytes(ref, opened.bytes, facts.name)),
    ]);
  }
}
