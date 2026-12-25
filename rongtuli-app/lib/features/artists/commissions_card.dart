import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

class CommissionsCard extends StatelessWidget {
  const CommissionsCard(this.p, {super.key});
  final Profile p;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return TulioCard(
      padding: const EdgeInsets.all(20),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          Text('Commissions', style: context.text(16, weight: 700)),
          p.commissionsOpen ? Pill('Open · ${p.slotsLeft} slot${p.slotsLeft == 1 ? '' : 's'}', tone: Tone.good) : const Pill('Closed'),
        ]),
        const SizedBox(height: 12),
        if (p.packages.isEmpty) Text('No packages yet.', style: context.text(14, colour: c.muted)),
        for (final (i, pack) in p.packages.indexed)
          Container(
            padding: const EdgeInsets.symmetric(vertical: 12),
            decoration: i == 0 ? null : BoxDecoration(border: Border(top: BorderSide(color: c.line))),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(pack.name, style: context.text(14, weight: 700)),
                  Text('About ${math.max(1, (pack.turnaroundDays / 7).round())} week${pack.turnaroundDays >= 11 ? 's' : ''}', style: context.text(12, colour: c.muted)),
                ]),
              ),
              Text('from ${money(pack.priceCents)}', style: context.text(14, weight: 700)),
            ]),
          ),
        if (p.commissionsOpen && !p.isMe)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Button(p.slotsLeft == 0 ? 'Slots are full' : 'Request a commission', wide: true, onTap: p.slotsLeft == 0 ? null : () => context.open('/commission/${p.username}')),
          ),
        if (p.isMe) Padding(padding: const EdgeInsets.only(top: 8), child: Button('Edit packages', wide: true, kind: Btn.soft, onTap: () => context.open('/studio/commissions'))),
        const SizedBox(height: 12),
        Text('Tulio holds your payment until you confirm the finished piece. Two rounds of changes included.', style: context.text(12, colour: c.muted)),
      ]),
    );
  }
}
