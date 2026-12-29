import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../core/vault/account_keys.dart';
import '../../core/vault/transfer.dart';
import '../../widgets/ui/ui.dart';
import '../keys/ask_artwork_key.dart';
import '../keys/key_gate.dart';
import '../keys/original_access.dart';
import 'data.dart';

/// Seller: name the buyer, check who it is, and transfer. The API only finds buyers who paid for this artwork.
Future<void> handOverTo(BuildContext context, {required String artworkId, required String title, String username = ''}) =>
    showModal<void>(context, title: 'Transfer ownership', builder: (_) => _HandOver(artworkId: artworkId, title: title, username: username));

class _HandOver extends ConsumerStatefulWidget {
  const _HandOver({required this.artworkId, required this.title, required this.username});
  final String artworkId, title, username;

  @override
  ConsumerState<_HandOver> createState() => _HandOverState();
}

class _HandOverState extends ConsumerState<_HandOver> with Acting {
  late final _name = input(widget.username);
  Transfer? _found;
  String? _code;

  Future<void> _find() => act(() async {
        final api = ref.read(apiProvider);
        final id = (await api.get<Json>('/artworks/${widget.artworkId}/original'))['id'];
        final t = Transfer.fromJson(await api.get<Json>('/originals/$id/transfer?username=${Uri.encodeQueryComponent(_name.text)}'));
        final code = t.toKeys == null ? null : await safetyCode(t.toKeys!.x, t.toKeys!.ed);
        if (mounted) {
          setState(() {
            _found = t;
            _code = code;
          });
        }
      });

  /// Seals the file key for the buyer on this device, and signs it over.
  Future<void> _give(Transfer found) async {
    final keys = await requireKeys(context, ref);
    if (keys == null || !mounted) return;
    var given = false;
    await act(() async {
      final api = ref.read(apiProvider);
      given = await withArtworkKey(context, 'Transfer ownership', (typed) async {
            // Fresh: the buyer's keys may have changed since the dialog opened.
            final t = Transfer.fromJson(await api.get<Json>('/transfers/${found.id}'));
            if (t.problem case final problem?) throw problem;
            final (to, toKeys) = (t.to, t.toKeys);
            if (to == null || toKeys == null) throw 'The buyer hasn’t made their keys yet. We tell you as soon as they have.';
            final open = await unlockOriginal(api, t.artworkId, keys, typed: typed);
            await api.post<Object?>('/transfers/${t.id}/offer', await handOver(keys, t.facts, open.fileKey, buyerId: to.id, buyerX: toKeys.x));
            return true;
          }) ??
          false;
    });
    if (!given || !mounted) return;
    ref.ownershipChanged();
    ref.read(toastsProvider.notifier).good('Handed over. ${found.to?.displayName ?? 'The buyer'} can accept it now.');
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final t = _found;
    if (t == null) {
      return Stacked(gap: 16, [
        Prose('Who bought “${widget.title}”? Ownership can only go to someone who has **paid for it on Tulio**.', colour: c.ink2),
        Field(label: 'Buyer’s username', child: TextBox(controller: _name, hint: '@username', onSubmitted: (_) => _find())),
        ListenableBuilder(listenable: _name, builder: (_, _) => Button('Check the payment', wide: true, busy: busy, onTap: _name.text.trim().isEmpty ? null : _find)),
      ]);
    }
    final to = t.to;
    return Stacked(gap: 16, [
      Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: c.goodSoft, borderRadius: BorderRadius.circular(16)),
        child: Row(spacing: 12, children: [
          Avatar(name: to?.displayName ?? '?', username: to?.username, url: to?.avatarUrl, size: 44),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(to?.displayName ?? '', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(16, weight: 700)),
              Text('@${to?.username} · paid, ${t.commissioned ? 'commission' : 'order'} #${t.orderNumber}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, colour: c.ink2)),
            ]),
          ),
        ]),
      ),
      if (t.toKeys == null)
        Text('They haven’t made their keys yet, so there is nothing to lock it for. We asked them to, and tell you as soon as they are ready.', style: context.text(14, colour: c.ink2))
      else ...[
        Bullets(const [
          'This device locks the original for them. The file is not uploaded again.',
          'When they accept, **your key stops working** and they get a new one.',
          'Your payment is released when they confirm. If the sale is refunded, you own it again.',
        ]),
        if (_code != null)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16)),
            child: Prose('Their safety code: **$_code**. To be extra sure it’s really them, ask them to read theirs from Settings.', size: 12, colour: c.muted),
          ),
        Button(busy ? 'Locking it for them…' : 'Transfer ownership', wide: true, busy: busy, onTap: () => _give(t)),
      ],
    ]);
  }
}
