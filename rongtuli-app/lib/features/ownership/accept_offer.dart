import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/api/api.dart';
import '../../core/data/json.dart';
import '../../core/files.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../core/vault/account_keys.dart';
import '../../core/vault/original.dart';
import '../../core/vault/transfer.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../keys/words.dart';
import '../keys/written_key_card.dart';
import 'data.dart';

typedef OpenedOffer = ({Transfer t, Offer offer, AccountKeys keys, Uint8List fileKey, FileFacts facts, Uint8List bytes});

/// Buyer: gets the locked file, checks the whole history and opens it on this device. Nothing changes yet.
Future<OpenedOffer> fetchOffer(Api api, String id, AccountKeys keys) async {
  final t = Transfer.fromJson(await api.get<Json>('/transfers/$id'));
  if (t.problem case final problem?) throw problem;
  if (t.sendAgain) throw 'You have new keys, so the seller has to hand it over again.';
  final offer = t.offer ?? (throw 'There is nothing to accept here. Reload the page.');
  final opened = await openOffer(keys, t.facts, offer, await api.postBytes('/transfers/$id/file', const {}));
  return (t: t, offer: offer, keys: keys, fileKey: opened.fileKey, facts: opened.facts, bytes: opened.bytes);
}

enum Verdict { accepted, wrong }

/// The original next to the picture on the page. `accepted`: they own it now, and saw their new key.
Future<Verdict?> showOffer(BuildContext context, OpenedOffer offer, {required Widget? visible}) async {
  final answer = await showModal<Object>(context, title: 'Is this what you bought?', wide: true, builder: (_) => _Offer(offer, visible: visible));
  if (answer is! String) return answer == null ? null : Verdict.wrong;
  if (context.mounted) {
    await showModal<void>(
      context,
      title: '“${offer.t.title}” is yours',
      builder: (context) => Stacked(gap: 12, [
        Prose('This is your new key. The seller’s key no longer works. Tulio keeps only a fingerprint of it, so **we can’t send it again**.', colour: context.c.ink2),
        WrittenKeyCard(answer, file: artworkFile(offer.t.title), done: 'Continue', onDone: () => Navigator.of(context).pop()),
      ]),
    );
  }
  return Verdict.accepted;
}

class _Offer extends ConsumerStatefulWidget {
  const _Offer(this.offer, {required this.visible});
  final OpenedOffer offer;
  final Widget? visible;

  @override
  ConsumerState<_Offer> createState() => _OfferState();
}

class _OfferState extends ConsumerState<_Offer> with Acting {
  /// Makes the new artwork key and becomes the owner.
  Future<void> _accept() async {
    final (o, api) = (widget.offer, ref.read(apiProvider));
    String? key;
    final done = await act(() async {
      final taken = await takeOver(o.keys, o.t.facts, o.offer, o.fileKey);
      await api.post<Object?>('/transfers/${o.t.id}/accept', taken.accept);
      key = taken.artworkKey;
    });
    if (!done || !mounted) return;
    ref.ownershipChanged();
    Navigator.of(context).pop<Object>(key);
  }

  @override
  Widget build(BuildContext context) {
    final (c, o) = (context.c, widget.offer);
    Widget side(String label, Widget? picture) => Expanded(
          child: Column(spacing: 6, children: [
            Container(
              height: context.isWide ? 288 : 192,
              width: double.infinity,
              clipBehavior: Clip.antiAlias,
              decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16)),
              child: picture,
            ),
            Text(label, style: context.text(12, weight: 600, colour: c.muted)),
          ]),
        );
    final yes = Button('Yes, become the owner', wide: true, busy: busy, onTap: _accept);
    final no = Button('No, something is wrong', wide: true, kind: Btn.ghost, onTap: busy ? null : () => Navigator.of(context).pop<Object>(Verdict.wrong));
    return Stacked(gap: 12, [
      Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
        side('The copy on Tulio', widget.visible),
        side('The original', Image.memory(o.bytes, cacheWidth: 1200, fit: BoxFit.contain, semanticLabel: '${o.t.title}, the original')),
      ]),
      Prose('**${o.facts.name}** · ${fileSize(o.facts.size)}'),
      Stacked(gap: 4, [
        for (final checked in const ['This is exactly the file the artist locked', 'Every change of owner so far is signed', 'Only this device opened it'])
          Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 8, children: [
            Padding(padding: const EdgeInsets.only(top: 2), child: Ico(TIcons.check, size: 16, colour: c.goodText)),
            Expanded(child: Text(checked, style: context.text(14, colour: c.ink2))),
          ]),
      ]),
      if (context.isWide) Row(spacing: 8, children: [Expanded(child: no), Expanded(child: yes)]) else ...[yes, no],
    ]);
  }
}
