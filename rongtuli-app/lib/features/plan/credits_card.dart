import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/pricing.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../core/uuid.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

/// Credits for applying to jobs: how many are left, packs to buy, and where they went.
class CreditsCard extends ConsumerStatefulWidget {
  const CreditsCard({super.key});

  @override
  ConsumerState<CreditsCard> createState() => _CreditsCardState();
}

class _CreditsCardState extends ConsumerState<CreditsCard> with Acting {
  static const _reasons = {'PURCHASE': 'Bought', 'APPLICATION': 'Applied to', 'RETURN': 'Returned: job removed', 'GRANT': 'From Tulio'};

  /// One id per purchase, kept while the same pack is tried again, so nothing is bought twice.
  (String pack, String id)? _purchase;

  Future<void> _buy(CreditPack pack) async {
    if (_purchase?.$1 != pack.id) _purchase = (pack.id, uuid());
    final bought = await act(what: pack.id, done: 'Credits added', changes: ['plan'], () => ref.read(apiProvider).post<Json>('/credits/buy', {'packId': pack.id, 'clientId': _purchase!.$2}));
    if (bought) _purchase = null;
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final perJob = ref.watch(pricingProvider).value?.cost(Charge.credits).now;
    return Loaded(
      ref.watch(creditsProvider),
      loader: const Skeleton(Shape.panel),
      retry: () => ref.invalidate(creditsProvider),
      builder: (Credits credits) => Panel(title: 'Job credits', gap: 12, children: [
        Text('${credits.balance}', style: context.title(30, weight: 800)),
        Text(perJob == 0 ? 'Applying to jobs is free right now, so you don’t need credits.' : 'Each application uses ${count(perJob ?? 1, 'credit')}. Credits come back only if Tulio removes the job.', style: context.text(14, colour: c.ink2)),
        if (perJob != null && perJob > 0)
          credits.packs.isEmpty
              ? Text('No packs are on sale right now.', style: context.text(14, colour: c.muted))
              : Grid(columns: context.isWide ? 3 : 2, gap: 12, children: [for (final p in credits.packs) _pack(context, p)]),
        if (credits.entries.isNotEmpty)
          More('History', children: [
            for (final e in credits.entries)
              Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
                Expanded(child: Prose('${_reasons[e.reason] ?? ''}${e.reason == 'APPLICATION' && e.jobId != null ? ' [${e.jobTitle!.replaceAll(RegExp(r'[\[\]]'), '')}](/jobs/${e.jobId})' : ''} · ${timeAgo(e.createdAt)}', colour: c.muted)),
                Text(e.delta > 0 ? '+${e.delta}' : '${e.delta}', style: context.text(14, weight: 700, colour: e.delta > 0 ? c.goodText : c.ink)),
              ]),
          ]),
      ]),
    );
  }

  Widget _pack(BuildContext context, CreditPack p) {
    final c = context.c;
    return Tap(
      label: 'Buy ${count(p.credits, 'credit')} for ${money(p.price.now)}',
      radius: 16,
      onTap: busy ? null : () => _buy(p),
      builder: (context, hover, _) => Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: hover ? c.main : c.line, width: hover ? 2 : 1)),
        child: Stacked(gap: 2, [
          Row(spacing: 8, children: [Flexible(child: Text(count(p.credits, 'credit'), style: context.text(18, weight: 800))), if (doing(p.id)) const Spinner()]),
          PriceTag(p.price, show: money),
        ]),
      ),
      child: const SizedBox(),
    );
  }
}
