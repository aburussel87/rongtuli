import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../core/vault/transfer.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/models.dart';
import '../keys/ask_artwork_key.dart';
import '../keys/key_gate.dart';
import '../keys/original_access.dart';
import 'data.dart';

/// Owner: who may look at the original, without owning it.
Future<void> shareOriginal(BuildContext context, String artworkId) => showModal<void>(context, title: 'Share the original', builder: (_) => _Share(artworkId));

class _Share extends ConsumerStatefulWidget {
  const _Share(this.artworkId);
  final String artworkId;

  @override
  ConsumerState<_Share> createState() => _ShareState();
}

class _ShareState extends ConsumerState<_Share> with Acting {
  late final _name = input();

  Future<void> _share(Viewers v) async {
    final keys = await requireKeys(context, ref);
    if (keys == null || !mounted) return;
    var shared = false;
    await act(() async {
      final (api, path) = (ref.read(apiProvider), '/originals/${v.originalId}/viewers');
      final found = await api.get<Json>('$path/keys?username=${Uri.encodeQueryComponent(_name.text)}');
      final (to, x) = (authorOf(found['member'] as Json), found['publicX'] as String);
      if (!mounted) return;
      shared = await withArtworkKey(context, 'Share the original', (typed) async {
            final open = await unlockOriginal(api, widget.artworkId, keys, typed: typed);
            await api.put<Object?>(path, {'userId': to.id, 'toX': x, 'sealed': await sealForViewer(open.fileKey, open.o.id, viewerId: to.id, viewerX: x)});
            return true;
          }) ??
          false;
    });
    if (!shared || !mounted) return;
    _name.clear();
    ref.invalidate(viewersProvider(widget.artworkId));
    ref.read(toastsProvider.notifier).good('Shared. They can look at it, but they don’t own it.');
  }

  Future<void> _stop(Viewers v, Author who) async {
    await act(what: who.id, () => ref.read(apiProvider).delete<Object?>('/originals/${v.originalId}/viewers/${who.id}'));
    if (mounted) ref.invalidate(viewersProvider(widget.artworkId));
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final viewers = ref.watch(viewersProvider(widget.artworkId));
    return Stacked(gap: 16, [
      Text('They can look at the full-size original on their device. They don’t own it and can’t pass it on through Tulio.', style: context.text(14, colour: c.ink2)),
      Loaded(
        viewers,
        loader: const Skeleton(Shape.lines),
        retry: () => ref.invalidate(viewersProvider(widget.artworkId)),
        builder: (Viewers v) => Stacked(gap: 16, [
          Field(
            label: 'Username',
            group: true,
            child: Row(spacing: 8, children: [
              Expanded(child: TextBox(controller: _name, label: 'Username', hint: '@username')),
              ListenableBuilder(listenable: _name, builder: (_, _) => Button('Share', busy: doing(''), onTap: _name.text.trim().isEmpty ? null : () => _share(v))),
            ]),
          ),
          for (final (:who, :shareAgain) in v.people)
            PersonRow(
              name: who.displayName,
              username: who.username,
              avatarUrl: who.avatarUrl,
              note: shareAgain ? 'Has new keys: share it again' : '@${who.username}',
              action: Button('Stop', small: true, kind: Btn.ghost, colour: c.badText, busy: doing(who.id), onTap: () => _stop(v, who)),
            ),
        ]),
      ),
      const Note('Stopping means we no longer give them the file. If they saved a copy while they could see it, nobody can take that back.', tone: Tone.warn),
    ]);
  }
}
