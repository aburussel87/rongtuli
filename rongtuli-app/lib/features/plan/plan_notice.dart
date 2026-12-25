import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

/// Across the studio, when a payment is due or the free plan hides artworks.
class PlanNotice extends ConsumerWidget {
  const PlanNotice({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final plan = ref.watch(planProvider).value;
    if (plan == null || (plan.status != 'GRACE' && !plan.canChoose && plan.hidden == 0)) return const SizedBox.shrink();
    final (fill, words) = (plan.canChoose ? Tone.bad : Tone.warn).of(context.c);
    final text = plan.canChoose
        ? 'Your plan ended. Choose the ${plan.freeArtworks} artworks that stay visible and for sale.'
        : plan.hidden > 0
            ? 'You are on the free plan: ${plan.hidden} of your artworks ${plan.hidden == 1 ? 'is' : 'are'} hidden. Pay for the artist plan to show them all.'
            : 'Your plan payment of ${money(plan.monthlyCents)} is due. Pay before ${dateText(plan.until)} to keep all your artworks shown.';
    return Container(
      margin: const EdgeInsets.only(bottom: 24),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(color: fill, borderRadius: BorderRadius.circular(16)),
      child: Row(spacing: 12, children: [
        Expanded(child: Text(text, style: context.text(14, weight: 500, colour: words))),
        Button(plan.canChoose ? 'Choose' : 'See my plan', small: true, kind: Btn.soft, onTap: () => context.go('/studio/plan')),
      ]),
    );
  }
}
