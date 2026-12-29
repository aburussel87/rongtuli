import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/save_file.dart';
import '../../core/session.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/private_picture.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';
import 'evidence_form.dart';

const _outcomes = {
  'OPEN': ('Under review', Tone.warn, 'The payment is held until this is decided. Our team reads the order, your messages on Tulio and everything added below.'),
  'REFUNDED': ('Refunded', Tone.good, 'Tulio decided the buyer gets everything back.'),
  'PARTIAL_REFUND': ('Payment split', Tone.good, 'Tulio decided to split the payment between you.'),
  'RELEASED': ('Payment released', Tone.info, 'Tulio decided the payment goes to the artist.'),
};

class DisputePage extends ConsumerWidget {
  const DisputePage(this.id, {super.key});
  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => PageBody.of(
        onRefresh: () => ref.refresh(disputeProvider(id).future),
        child: Loaded(
          ref.watch(disputeProvider(id)),
          loader: const Skeleton(Shape.detail),
          retry: () => ref.invalidate(disputeProvider(id)),
          builder: (Dispute d) => Align(alignment: Alignment.topLeft, child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 768), child: _case(context, ref, d))),
        ),
      );

  Widget _case(BuildContext context, WidgetRef ref, Dispute d) {
    final c = context.c;
    final me = ref.watch(memberIdProvider);
    final (label, tone, text) = _outcomes[d.status]!;
    final open = d.status == 'OPEN';
    final (String, String)? about = switch (d) {
      Dispute(order: final o?) => ('Order ${o.code}', '${o.sellerId == me ? '/studio' : ''}/orders/${o.id}'),
      Dispute(commission: final o?) => ('Commission #${o.number}: ${o.title}', '/commissions/${o.id}'),
      _ => null,
    };
    final facts = [
      ('Payment', money(d.paidCents)),
      if (open && d.evidenceDueAt != null) ('Add evidence by', dateText(d.evidenceDueAt)),
      if (open && d.decisionDueAt != null) ('Decision by', dateText(d.decisionDueAt)),
      if (d.refundCents > 0) ('Back to the buyer', money(d.refundCents)),
    ];
    return Stacked(gap: 20, [
      TitleRow(title: 'Your case', under: about == null ? null : TextLink(about.$1, onTap: () => context.open(about.$2)), state: Pill(label, tone: tone)),
      Note(text, ink: true),
      Grid(columns: context.isWide ? 3 : 2, gap: 12, children: [
        for (final (name, value) in facts)
          TulioCard(padding: const EdgeInsets.all(16), child: Stacked(gap: 2, [Text(name, style: context.text(12, colour: c.muted)), Text(value, style: context.text(14, weight: 700))])),
      ]),
      if (d.decidedAt != null)
        Panel(title: 'The decision', gap: 8, children: [Text(dateText(d.decidedAt), style: context.text(14, colour: c.muted)), if (d.decisionNote != null) Text(d.decisionNote!, style: context.text(14))]),
      Panel(title: caseLabel[d.kind], gap: 8, children: [
        Text('Opened by ${d.openedBy != null && d.openedBy!.id == me ? 'you' : (d.openedBy?.displayName ?? 'a member')} on ${dateText(d.createdAt)}', style: context.text(14, colour: c.muted)),
        Text(d.reason, style: context.text(14)),
      ]),
      Panel(title: 'Evidence', gap: 20, children: [
        if (d.evidence.isEmpty) Text('Nothing added yet.', style: context.text(14, colour: c.muted)),
        for (final e in d.evidence) _evidence(context, ref, e, me),
        if (d.canAddEvidence)
          EvidenceForm(d.id)
        else if (open)
          Text('The time to add evidence is over. Our team is deciding now.', style: context.text(14, colour: c.muted)),
      ]),
      Prose('Only what happened on Tulio counts as evidence, and our decision is final on Tulio. It does not affect your legal rights. Read [how cases are decided](/legal/protect).', size: 12, colour: c.muted),
    ]);
  }

  Widget _evidence(BuildContext context, WidgetRef ref, Evidence e, String? me) {
    final c = context.c;
    String path(EvidenceFile f) => '/disputes/$id/files/${f.id}';
    return Container(
      padding: const EdgeInsets.only(left: 16),
      decoration: BoxDecoration(border: Border(left: BorderSide(color: c.line, width: 2))),
      child: Stacked(gap: 6, [
        Prose('**${e.author != null && e.author!.id == me ? 'You' : (e.author?.displayName ?? 'A member')}** · ${timeAgo(e.createdAt)}', size: 12, colour: c.muted),
        if (e.body.isNotEmpty) Text(e.body, style: context.text(14)),
        if (e.files.isNotEmpty)
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final f in e.files)
              if (f.isPhoto) PrivateThumb(path(f), name: f.name, size: 80) else Button(f.name, small: true, kind: Btn.soft, icon: const Ico(TIcons.fileIcon, size: 16), onTap: () => saveFile(ref, path(f), name: f.name)),
          ]),
      ]),
    );
  }
}
