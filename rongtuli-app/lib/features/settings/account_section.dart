import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';
import 'data.dart';
import 'settings_section.dart';

class AccountSection extends ConsumerWidget {
  const AccountSection(this.me, {super.key});
  final Account me;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.c;
    Widget fact(String name, String value) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(name, style: context.text(14, colour: c.muted)),
          Text(value, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, weight: 600)),
        ]);
    final facts = [fact('Username', '@${me.username}'), fact('Email', me.email), fact('Member since', dateText(me.createdAt))];
    final confirmed = me.adultConfirmedAt;
    return SettingsSection(
      title: 'Account',
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 20, children: [
        if (context.isWide) Row(spacing: 12, children: [for (final f in facts) Expanded(child: f)]) else Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: facts),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(color: c.surface2.withValues(alpha: 0.7), borderRadius: BorderRadius.circular(16)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 4, children: [
            Text('Age confirmation', style: context.text(14, weight: 600)),
            Text(
              confirmed == null
                  ? 'Buying, selling and commissions are for people aged 18 and over.'
                  : "You confirmed you're 18 or older on ${dateText(confirmed)}. You can buy, sell and take commissions.",
              style: context.text(14, colour: c.muted),
            ),
            if (confirmed == null)
              Padding(padding: const EdgeInsets.only(top: 8), child: Button("I'm 18 or older", kind: Btn.soft, small: true, onTap: () => requireAdult(context, ref, () => ref.invalidate(accountProvider)))),
          ]),
        ),
      ]),
    );
  }
}
