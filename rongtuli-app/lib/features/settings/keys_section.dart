import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../core/vault/account_keys.dart';
import '../../core/vault/bytes.dart';
import '../../core/vault/written_key.dart';
import '../../widgets/ui/ui.dart';
import '../keys/key_gate.dart';
import '../keys/my_keys.dart';
import '../keys/words.dart';
import '../keys/written_key_card.dart';
import 'settings_section.dart';

final _safetyCodeProvider = FutureProvider.autoDispose<String?>((ref) async {
  final server = (await ref.watch(myKeysProvider.future)).server;
  return server == null ? null : safetyCode(server.publicX, server.publicEd);
});

/// The keys that open a member's digital originals.
class KeysSection extends ConsumerWidget {
  const KeysSection({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final mine = ref.watch(myKeysProvider).value;
    final (c, code) = (context.c, ref.watch(_safetyCodeProvider).value);
    if (mine == null) return const SettingsSection(title: 'Ownership keys', child: SizedBox.shrink());
    final (text, button) = switch (mine) {
      (server: null, keys: _) => ('You don’t have ownership keys yet. You get them with your first digital artwork, or make them now.', 'Make my keys'),
      (server: _, keys: null) => ('This device can’t open your digital originals yet. Enter your recovery key once.', 'Enter my recovery key'),
      _ => ('This device can open and sign for your digital originals.', null),
    };
    Future<void> ready() async {
      if (await requireKeys(context, ref) != null) ref.read(toastsProvider.notifier).good('This device is ready');
    }

    return SettingsSection(
      title: 'Ownership keys',
      child: Stacked(gap: 14, [
        Text(text, style: context.text(14, colour: c.ink2)),
        if (code != null)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16)),
            child: Stacked(gap: 3, [
              Text('Your safety code', style: context.text(14, weight: 700)),
              Text(code, style: context.text(14, colour: c.ink2).copyWith(letterSpacing: 1)),
              Text('Someone who sends you an original can compare it with the one they see.', style: context.text(12, colour: c.muted)),
            ]),
          ),
        Align(
          alignment: Alignment.centerLeft,
          child: button != null
              ? Button(button, small: true, onTap: ready)
              : Button('Get a new recovery key', small: true, kind: Btn.soft, onTap: () => showModal<void>(context, title: 'Your new recovery key', builder: (_) => _NewRecovery(mine.keys!, mine.server!.number + 1))),
        ),
      ]),
    );
  }
}

class _NewRecovery extends ConsumerStatefulWidget {
  const _NewRecovery(this.keys, this.number);
  final AccountKeys keys;
  final int number;

  @override
  ConsumerState<_NewRecovery> createState() => _NewRecoveryState();
}

class _NewRecoveryState extends ConsumerState<_NewRecovery> with Acting {
  final _recovery = newWrittenKey();
  late final _written = writeKey(KeyKind.recovery, _recovery);

  /// The old one keeps working until the new one is written down.
  Future<void> _use() async {
    final done = await act(done: 'Your new recovery key works from now on', () async {
      final backup = await widget.keys.backup(_recovery);
      await ref.read(apiProvider).put<Object?>('/me/keys/backup', {'backup': b64(backup), 'number': widget.number, 'signature': await widget.keys.signRecovery(widget.number, backup)});
    });
    ref.invalidate(myKeysProvider);
    if (done && mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) => Stacked(gap: 12, [
        Text('The old one works until you press the button below. We show this one once and can’t send it again.', style: context.text(14, colour: context.c.ink2)),
        FutureBuilder(
          future: _written,
          builder: (context, key) => key.data == null ? const SizedBox(height: 120) : WrittenKeyCard(key.data!, file: recoveryFile, done: 'Use this one from now on', busy: busy, onDone: _use),
        ),
      ]);
}
