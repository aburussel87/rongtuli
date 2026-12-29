import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../widgets/ui/ui.dart';
import '../studio/studio_body.dart';
import 'credits_card.dart';
import 'data.dart';
import 'keep_works.dart';
import 'plan_card.dart';

class PlanPage extends ConsumerWidget {
  const PlanPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final plan = ref.watch(planProvider).value;
    return StudioBody(
      title: 'Plan and credits',
      note: 'What uploading and selling on Tulio costs you. Buyers never pay for an account. [See all prices](/pricing) · [Receipts](/receipts)',
      onRefresh: () => Future.wait([ref.refresh(planProvider.future), ref.refresh(creditsProvider.future)]),
      slivers: [
        if (plan?.canChoose ?? false) KeepWorks(plan!),
        SliverToBoxAdapter(
          child: context.hasRail
              ? const Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 24, children: [Expanded(child: PlanCard()), Expanded(child: Anchor('credits', child: CreditsCard()))])
              : const Stacked(gap: 24, [PlanCard(), Anchor('credits', child: CreditsCard())]),
        ),
      ],
    );
  }
}
