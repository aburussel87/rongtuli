import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import '../auth/log_out.dart';
import 'settings_section.dart';

class CloseAccountSection extends StatelessWidget {
  const CloseAccountSection({super.key});

  @override
  Widget build(BuildContext context) => SettingsSection(
        title: 'Close account',
        child: Align(
          alignment: Alignment.centerLeft,
          child: Button('Close my account', kind: Btn.ghost, colour: context.c.badText, onTap: () async {
            final closed = await showModal<bool>(context, title: 'Close your account?', builder: (_) => const _Question());
            if (closed == true && context.mounted) context.open('/');
          }),
        ),
      );
}

class _Question extends ConsumerStatefulWidget {
  const _Question();

  @override
  ConsumerState<_Question> createState() => _QuestionState();
}

class _QuestionState extends ConsumerState<_Question> {
  bool _busy = false;
  Object? _error;

  Future<void> _close() async {
    setState(() => _busy = true);
    try {
      await ref.read(apiProvider).post<Object?>('/me/close-account');
      await logOut(ref);
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e;
      });
    }
  }

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 12, children: [
        Text(
          "Your profile and artworks will be hidden and you'll be signed out. Finish or cancel open orders and commissions first. Records we must keep for tax and disputes are retained as described in the privacy policy.",
          style: context.text(14, colour: context.c.ink2),
        ),
        ErrorBox(_error),
        ModalActions([
          Button('Keep my account', kind: Btn.ghost, onTap: () => Navigator.of(context).pop(false)),
          Button('Close account', kind: Btn.danger, busy: _busy, onTap: _close),
        ]),
      ]);
}
