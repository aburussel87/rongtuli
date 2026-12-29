import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';
import '../commissions/commission_list.dart';
import '../commissions/data.dart';
import 'data.dart';
import 'package_manager.dart';
import 'studio_body.dart';

/// Commissions asked of me, and what I offer.
class StudioCommissionsPage extends ConsumerWidget {
  const StudioCommissionsPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final group = GoRouterState.of(context).uri.queryParameters['group'] ?? 'active';
    final list = commissionSlivers(context, ref, making: true, group: group, onGroup: (g) => context.go('/studio/commissions?group=$g'));
    const settings = Stacked(gap: 24, [CommissionSettings(), PackageManager()]);
    return StudioBody(
      title: 'Commissions',
      onRefresh: () => ref.refresh(commissionsProvider((making: true, group: group)).future),
      slivers: [
        if (context.hasRail)
          SliverCrossAxisGroup(slivers: [
            SliverCrossAxisExpanded(flex: 1, sliver: SliverMainAxisGroup(slivers: list)),
            const SliverConstrainedCrossAxis(maxExtent: 384, sliver: SliverPadding(padding: EdgeInsets.only(left: 24), sliver: SliverToBoxAdapter(child: settings))),
          ])
        else ...[
          // The list can go on for long, so on phones the settings come first.
          const SliverToBoxAdapter(child: Padding(padding: EdgeInsets.only(bottom: 24), child: settings)),
          ...list,
        ],
      ],
    );
  }
}

class CommissionSettings extends ConsumerWidget {
  const CommissionSettings({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) =>
      Loaded(ref.watch(commissionProfileProvider), loader: const Skeleton(Shape.panel), retry: () => ref.invalidate(commissionProfileProvider), builder: (CommissionProfile p) => _SettingsForm(p, key: ValueKey(p)));
}

class _SettingsForm extends ConsumerStatefulWidget {
  const _SettingsForm(this.p, {super.key});
  final CommissionProfile p;

  @override
  ConsumerState<_SettingsForm> createState() => _SettingsFormState();
}

class _SettingsFormState extends ConsumerState<_SettingsForm> with Acting {
  late bool _open = widget.p.open;
  late final _slots = input('${widget.p.slots}'), _days = input('${widget.p.replyDays}');

  Future<void> _save() async {
    final (slots, days) = (int.tryParse(_slots.text), int.tryParse(_days.text));
    if (wrong([if (slots == null || slots < 1 || slots > 20) 'Open slots: a number from 1 to 20', if (days == null || days < 1 || days > 14) 'Reply within: 1 to 14 days'])) return;
    Future<void> save() => act(done: 'Commission settings saved', changes: ['commissions'], () async {
          await ref.read(apiProvider).patch<Json>('/me/profile', {'commissionsOpen': _open, 'commissionSlots': slots, 'commissionReplyDays': days});
          await ref.read(sessionProvider.notifier).refresh();
        });
    return _open ? requireAdult(context, ref, save) : save();
  }

  @override
  Widget build(BuildContext context) {
    Widget number(TextEditingController text) => TextBox(controller: text, keyboard: TextInputType.number, format: [FilteringTextInputFormatter.digitsOnly]);
    return Panel(title: 'Settings', children: [
      CheckRow('Taking commissions', bold: true, on: _open, onTap: () => setState(() => _open = !_open)),
      Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
        Expanded(child: Field(label: 'Open slots', hint: 'Max commissions in progress at once', child: number(_slots))),
        Expanded(child: Field(label: 'Reply within (days)', child: number(_days))),
      ]),
      Button('Save', wide: true, busy: busy, onTap: _save),
      Prose('Buyers see your page at [/commission/${widget.p.username}](/commission/${widget.p.username})', size: 12, align: TextAlign.center, colour: context.c.muted),
    ]);
  }
}
