import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/models.dart';
import '../auth/gate.dart';

/// Asks the owner in a chat to sell a digital original, or to name another price.
class AskToOwn extends ConsumerWidget {
  const AskToOwn(this.art, {super.key, required this.forSale});
  final ArtworkDetail art;
  final bool forSale;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Padding(
        padding: const EdgeInsets.only(top: 12),
        child: Button(
          forSale ? 'Ask about the price' : 'Ask to own it',
          kind: Btn.soft,
          small: forSale,
          wide: !forSale,
          onTap: () => requireLogin(context, ref, () async {
            final chat = await showModal<String>(context, title: 'Ask to own it', builder: (_) => _Ask(art));
            if (chat != null && context.mounted) context.open('/messages/$chat');
          }),
        ),
      );
}

class _Ask extends ConsumerStatefulWidget {
  const _Ask(this.art);
  final ArtworkDetail art;

  @override
  ConsumerState<_Ask> createState() => _AskState();
}

class _AskState extends ConsumerState<_Ask> with Acting {
  late final _note = input();

  Future<void> _send() async {
    String? chat;
    final done = await act(changes: ['messages'], () async {
      final note = _note.text.trim();
      chat = (await ref.read(apiProvider).post<Json>('/artworks/${widget.art.id}/ownership-request', {if (note.isNotEmpty) 'note': note}))['conversationId'] as String;
    });
    if (done && mounted) Navigator.of(context).pop(chat);
  }

  @override
  Widget build(BuildContext context) => Stacked(gap: 16, [
        Text('Your request goes to ${widget.art.artist.displayName} as a message. They can name a price only you see. You pay on Tulio, and we hold the money until “${widget.art.title}” is yours.',
            style: context.text(14, colour: context.c.ink2)),
        Field(label: 'Add a note (optional)', child: TextBox(controller: _note, lines: 3, maxLines: 6, maxLength: 1000, hint: 'Why you like it, or what you would pay', capitals: TextCapitalization.sentences)),
        Button('Send the request', wide: true, busy: busy, onTap: _send),
      ]);
}
