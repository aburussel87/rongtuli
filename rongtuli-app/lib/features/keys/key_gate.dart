import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../core/vault/account_keys.dart';
import '../../core/vault/box.dart';
import '../../core/vault/bytes.dart';
import '../../core/vault/written_key.dart';
import '../../widgets/ui/ui.dart';
import '../auth/otp_input.dart';
import '../auth/sign_in.dart';
import 'my_keys.dart';
import 'words.dart';
import 'written_key_card.dart';

/// The member's account keys, after making or unlocking them when needed. Null: they closed the dialog.
Future<AccountKeys?> requireKeys(BuildContext context, WidgetRef ref) async {
  final MyKeys mine;
  try {
    mine = await ref.refresh(myKeysProvider.future);
  } catch (e) {
    ref.read(toastsProvider.notifier).bad(e);
    return null;
  }
  if (mine.keys != null) return mine.keys;
  if (!context.mounted) return null;
  final server = mine.server;
  final keys = await (server == null
      ? showModal<AccountKeys>(context, title: 'Your recovery key', builder: (_) => const _Setup())
      : showModal<AccountKeys>(context, title: 'Enter your recovery key', builder: (_) => _Unlock(server)));
  ref.invalidate(myKeysProvider);
  return keys;
}

/// Makes a member's account keys on this device. `code`: they replace older ones.
class _Setup extends ConsumerStatefulWidget {
  const _Setup({this.code});
  final String? code;

  @override
  ConsumerState<_Setup> createState() => _SetupState();
}

class _SetupState extends ConsumerState<_Setup> with Acting {
  ({AccountKeys keys, String written, Json body})? _made;

  Future<void> _make() => act(() async {
        final (keys, recovery) = (await AccountKeys.create(ref.read(memberIdProvider)!), newWrittenKey());
        final backup = await keys.backup(recovery);
        final body = {'publicX': b64(keys.publicX), 'publicEd': b64(keys.publicEd), 'backup': b64(backup), 'signature': await keys.signKeys(backup)};
        _made = (keys: keys, written: await writeKey(KeyKind.recovery, recovery), body: body);
      });

  Future<void> _keep() async {
    final (made, code) = (_made!, widget.code);
    final done = await act(() async {
      // On this device first: once the API has them they have to be somewhere.
      await const KeyStore().save(made.keys);
      await ref.read(apiProvider).post<Object?>(code == null ? '/me/keys' : '/me/keys/replace', {...made.body, 'code': ?code});
    });
    if (done && mounted) Navigator.of(context).pop(made.keys);
  }

  @override
  Widget build(BuildContext context) {
    final ink = context.c.ink2;
    return switch (_made) {
      null => Stacked(gap: 20, [
          Prose('Digital originals are locked on your device, so nobody else can open them, not even Tulio. For that you get one **recovery key**. You need it when you use a new phone or browser.', colour: ink),
          Button('Make my recovery key', wide: true, busy: busy, onTap: _make),
        ]),
      final made => Stacked(gap: 12, [
          Prose('This is your recovery key. **We show it once and can’t send it again.** Without it, a new device can’t open your originals.', colour: ink),
          WrittenKeyCard(made.written, file: recoveryFile, done: 'Continue', busy: busy, onDone: _keep),
        ]),
    };
  }
}

/// The first time on a new device: the recovery key brings the account keys here.
class _Unlock extends ConsumerStatefulWidget {
  const _Unlock(this.server);
  final ServerKeys server;

  @override
  ConsumerState<_Unlock> createState() => _UnlockState();
}

class _UnlockState extends ConsumerState<_Unlock> with Acting {
  late final _text = input();

  Future<void> _open() async {
    final s = widget.server;
    AccountKeys? keys;
    final done = await act(() async {
      final recovery = await readKey(KeyKind.recovery, _text.text);
      if (recovery == null) throw const CantOpen('That isn’t a recovery key. Check every letter: it starts with TR and has 9 groups of 4.');
      try {
        keys = await openBackup(ref.read(memberIdProvider)!, recovery, unb64(s.backup), s.publicX, s.publicEd);
      } on CantOpen {
        throw const CantOpen('This recovery key doesn’t belong to your account, or you made a newer one since.');
      }
      await const KeyStore().save(keys!);
    });
    if (done && mounted) Navigator.of(context).pop(keys);
  }

  /// Making new keys takes this dialog's place, and its answer is this one's.
  Future<void> _lost() async {
    final keys = await showModal<AccountKeys>(context, title: 'Make new keys', builder: (_) => const _Lost());
    if (keys != null && mounted) Navigator.of(context).pop(keys);
  }

  @override
  Widget build(BuildContext context) => Stacked(gap: 16, [
        Text('This device doesn’t have your keys yet. Enter your recovery key once, and it can open your originals from then on.', style: context.text(14, colour: context.c.ink2)),
        Field(label: 'Recovery key', child: TextBox(controller: _text, hint: 'TR-XXXX-XXXX-…', lines: 2, maxLines: 3, capitals: TextCapitalization.characters)),
        Button('Open my keys', wide: true, busy: busy, onTap: _open),
        Center(child: TextLink('I lost my recovery key', onTap: _lost)),
      ]);
}

/// Says what is lost, then asks for a code from the member's email before new keys are made.
class _Lost extends ConsumerStatefulWidget {
  const _Lost();

  @override
  ConsumerState<_Lost> createState() => _LostState();
}

class _LostState extends ConsumerState<_Lost> with Acting {
  late final _code = input();
  bool _sent = false;
  String? _given;

  Future<void> _send() async {
    if (await act(() => ref.read(apiProvider).post<Object?>('/me/keys/replace-code')) && mounted) setState(() => _sent = true);
  }

  @override
  Widget build(BuildContext context) {
    final style = context.text(14, colour: context.c.ink2);
    if (_given case final code?) return _Setup(code: code);
    if (!_sent) {
      return Stacked(gap: 10, [
        Text('You can make new keys. Before you do:', style: style),
        Text('• Another phone or browser that still opens your originals can give you a new recovery key: Settings, then Ownership keys.', style: style),
        Text('• With new keys, each original you own needs its own artwork key once (it starts with TA).', style: style),
        Text('• An original whose artwork key is lost too can’t be opened by anyone, ever.', style: context.text(14, weight: 600, colour: context.c.badText)),
        const SizedBox(height: 4),
        Button('Email me a code', wide: true, busy: busy, onTap: _send),
      ]);
    }
    final length = ref.watch(signInWaysProvider).value?.codeLength ?? 6;
    return Stacked(gap: 20, [
      Prose('Enter the code we sent to **${ref.watch(meProvider)?.email}**.', colour: context.c.ink2),
      OtpInput(length: length, controller: _code, onDone: (code) => setState(() => _given = code)),
    ]);
  }
}
