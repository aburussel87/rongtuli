import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/live/topics.dart';
import '../../core/money.dart';
import '../../core/pricing.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../studio/studio_body.dart';
import 'ad_form.dart';
import 'data.dart';
import 'promote_form.dart';

class PromotePage extends ConsumerStatefulWidget {
  const PromotePage({super.key});

  @override
  ConsumerState<PromotePage> createState() => _PromotePageState();
}

class _PromotePageState extends ConsumerState<PromotePage> {
  bool _ad = false;

  @override
  Widget build(BuildContext context) => StudioBody(
        title: 'Promote',
        note: 'Be shown at the top of search results, in the feed and on category pages, always with a “Promoted” tag. You can run up to 5 at a time. A page shows one of yours per visit, so everyone gets a fair turn. [Rules](/legal/selling#promoted)',
        onRefresh: () => ref.refresh(myPromotionsProvider.future),
        slivers: [
          SliverToBoxAdapter(
            child: TwoColumns(
              split: context.hasRail,
              sideWidth: 420,
              main: Panel(gap: 0, children: [
                Tabs<bool>(tabs: const [TabItem(false, 'My work', TIcons.easel), TabItem(true, 'Company ad', TIcons.megaphone)], value: _ad, onChanged: (v) => setState(() => _ad = v)),
                Loaded(ref.watch(pricingProvider), loader: const Skeleton(Shape.form), retry: () => ref.invalidate(pricingProvider), builder: (Pricing p) => _ad ? AdForm(p) : PromoteForm(p)),
              ]),
              side: Stacked(gap: 12, [
                Text('My promotions', style: context.text(14, weight: 700)),
                Loaded(
                  ref.watch(myPromotionsProvider),
                  loader: const Skeleton(Shape.lines),
                  retry: () => ref.invalidate(myPromotionsProvider),
                  builder: (List<Promotion> items) => items.isEmpty
                      ? const Empty(title: 'Nothing promoted yet', body: 'Choose something above. It shows up in the feed, in Explore or on the jobs board within a minute.')
                      : Stacked(gap: 12, [for (final p in items) _promotion(context, p)]),
                ),
              ]),
            ),
          ),
        ],
      );

  void _stop(Promotion p) {
    final (api, topic) = (ref.read(apiProvider), ref.read(topicProvider('promotions').notifier));
    ask(
      context,
      title: 'Stop this promotion?',
      body: '“${p.name}” goes back to being shown normally.${p.totalCents > 0 ? ' The days that are left are not refunded.' : ''}',
      no: 'Keep it running',
      yes: 'Stop',
      kind: Btn.danger,
      run: (_) async {
        await api.post<Object?>('/promotions/${p.id}/stop');
        topic.changed();
      },
    );
  }

  Widget _promotion(BuildContext context, Promotion p) {
    final c = context.c;
    return Panel(gap: 12, children: [
      Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(p.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(16, weight: 700)),
            Text('${p.endsAt != null ? '${dateText(p.startsAt)} to ${dateText(p.endsAt)}' : '${count(p.days, 'day')}, starting when approved'} · ${p.totalCents > 0 ? money(p.totalCents) : 'Free'}', style: context.text(12, colour: c.muted)),
          ]),
        ),
        p.pill,
      ]),
      if (p.staffNote != null) Note('${p.staffNote}${p.refundCents > 0 ? ' You got ${money(p.refundCents)} back.' : ''}', tone: Tone.bad),
      if (p.startsAt != null)
        Row(spacing: 24, children: [
          Prose('**${compact(p.views)}** views'),
          Prose('**${compact(p.clicks)}** clicks'),
          if (p.isRunning) ...[const Spacer(), TextLink('Stop', colour: c.badText, onTap: () => _stop(p))],
        ]),
    ]);
  }
}
