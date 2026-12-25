import 'dart:math' as math;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../widgets/ui/ui.dart';
import '../messages/thread/thread_view.dart';
import 'commission_sidebar.dart';
import 'commission_work.dart';
import 'data.dart';

/// One commission, for either side: where it stands, the work, the chat and the terms.
class CommissionPage extends ConsumerWidget {
  const CommissionPage(this.id, {super.key});
  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => PageBody.of(
        onRefresh: () => ref.refresh(commissionProvider(id).future),
        child: Loaded(ref.watch(commissionProvider(id)), retry: () => ref.invalidate(commissionProvider(id)), builder: (CommissionDetail c) => _commission(context, c)),
      );

  Widget _commission(BuildContext context, CommissionDetail c) {
    final other = c.other;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      BackLink('Commissions', to: c.isBuyer ? '/commissions' : '/studio/commissions'),
      TitleRow(
        title: c.title,
        under: Wrap(children: [
          Text('Commission #${c.number} · ${c.isBuyer ? 'by' : 'for'} ', style: context.text(14, colour: context.c.muted)),
          if (other == null) Text('a deleted account', style: context.text(14, colour: context.c.muted)) else TextLink(other.displayName, onTap: () => context.open('/@${other.username}')),
        ]),
        state: commissionPill(c.status, making: !c.isBuyer),
      ),
      const SizedBox(height: 20),
      _Stages(c.stages),
      const SizedBox(height: 24),
      TwoColumns(
        sideWidth: 360,
        main: Stacked(gap: 24, [
          CommissionWork(c),
          if (c.conversationId case final chat?)
            Stacked(gap: 12, [
              Text('Messages', style: context.title(20)),
              Container(
                height: math.min(608, MediaQuery.sizeOf(context).height * 0.8),
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(borderRadius: BorderRadius.circular(16)),
                foregroundDecoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: context.c.line)),
                child: ThreadView(chat, key: ValueKey(chat), place: '/commissions/$id'),
              ),
            ]),
        ]),
        side: CommissionSidebar(c),
      ),
    ]);
  }
}

class _Stages extends StatelessWidget {
  const _Stages(this.stages);
  final List<({String label, String state})> stages;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final at = stages.indexWhere((s) => s.state == 'current');
    return Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 8, children: [
      Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: context.isWide ? 8 : 6, children: [
        for (final s in stages)
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 6, children: [
              Container(
                height: 6,
                decoration: BoxDecoration(
                  color: switch (s.state) { 'done' => c.main, 'current' => c.main.withValues(alpha: 0.55), 'stopped' => c.line, _ => c.surface2 },
                  borderRadius: BorderRadius.circular(3),
                ),
              ),
              if (context.isWide) Text(s.label, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, weight: s.state == 'current' ? 700 : 400, colour: s.state == 'current' ? c.ink : c.muted)),
            ]),
          ),
      ]),
      // Phones: one readable line instead of seven squeezed labels.
      if (!context.isWide && at >= 0) Prose('Step ${at + 1} of ${stages.length}: **${stages[at].label}**', size: 12, colour: c.muted),
    ]);
  }
}
