import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../push/push_section.dart';
import 'account_section.dart';
import 'appearance_section.dart';
import 'close_account_section.dart';
import 'data.dart';
import 'device_list.dart';
import 'keys_section.dart';
import 'settings_section.dart';

class SettingsPage extends ConsumerWidget {
  const SettingsPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final account = ref.watch(accountProvider);
    return PageBody.of(
      child: Loaded(account, loader: const Skeleton.of([Shape.header, Shape.panels]), retry: () => ref.invalidate(accountProvider), builder: (me) {
        final first = [AccountSection(me), const PushSection(), const KeysSection()];
        final second = [
          SettingsSection(
            title: 'Signing in',
            child: Text.rich(
              TextSpan(children: [
                const TextSpan(text: "Tulio doesn't use passwords. You sign in with Google or with a one-time code sent to "),
                TextSpan(text: me.email, style: context.text(14, weight: 700)),
                const TextSpan(text: '.'),
              ]),
              style: context.text(14, colour: context.c.ink2),
            ),
          ),
          const DeviceList(),
          const CloseAccountSection(),
        ];
        return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          PageHeader(title: 'Settings', icon: TIcons.gear, action: TextLink('View or edit your profile →', onTap: () => context.open('/@${me.username}'))),
          const AppearanceSection(),
          const SizedBox(height: 20),
          if (context.hasRail)
            Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 20, children: [Expanded(child: Column(spacing: 20, children: first)), Expanded(child: Column(spacing: 20, children: second))])
          else
            Column(spacing: 20, children: [...first, ...second]),
        ]);
      }),
    );
  }
}
