import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/live/topics.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import '../artists/experience_badge.dart';
import 'models.dart';

/// The offers on my job. Choosing one turns the job into a commission, which is then paid.
class Applicants extends ConsumerWidget {
  const Applicants(this.job, {super.key});
  final JobDetail job;

  Future<void> _choose(BuildContext context, WidgetRef ref, Application a) async {
    final topics = [for (final name in const ['jobs', 'commissions']) ref.read(topicProvider(name).notifier)];
    final api = ref.read(apiProvider);
    String? commission;
    final chosen = await ask(
      context,
      title: 'Choose ${a.artist!.displayName}?',
      body: 'The job closes and becomes a commission for ${money(a.priceCents)}, finished by ${dateText(a.dueDate)}. You pay on the next page, and Tulio holds the payment until you confirm the finished piece.',
      yes: 'Choose this artist',
      run: (_) async {
        commission = (await api.post<Json>('/jobs/${job.id}/applications/${a.id}/choose'))['commissionId'] as String;
        for (final topic in topics) {
          topic.changed();
        }
      },
    );
    if (chosen && context.mounted) context.open('/commissions/$commission');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.c;
    return Stacked(gap: 12, [
      Text('Offers (${job.applications.length})', style: context.title(20)),
      if (job.applications.isEmpty) Panel(children: [Text('No offers yet. You get a notification for each one.', style: context.text(14, colour: c.muted))]),
      for (final a in job.applications)
        Container(
          foregroundDecoration: a.status == 'CHOSEN' ? BoxDecoration(borderRadius: BorderRadius.circular(cardRadius), border: Border.all(color: c.good, width: 2)) : null,
          child: Panel(gap: 14, children: [
            Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
              Avatar(name: a.artist!.displayName, username: a.artist!.username, url: a.artist!.avatarUrl, size: 40),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 2, children: [
                  Text(a.artist!.displayName, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(16, weight: 700)),
                  if (a.rating == null)
                    Text('No reviews yet', style: context.text(12, colour: c.muted))
                  else
                    Wrap(spacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [Stars(a.rating!), Text('${a.rating} (${a.reviewCount})', style: context.text(12, colour: c.muted))]),
                  ExperienceBadge(a.experience),
                ]),
              ),
              Column(crossAxisAlignment: CrossAxisAlignment.end, children: [Text(money(a.priceCents), style: context.text(18, weight: 800)), Text('by ${dateText(a.dueDate)}', style: context.text(12, colour: c.muted)), if (a.deliveryDays > 0) Text('${count(a.deliveryDays, 'day')} of it delivery', style: context.text(12, colour: c.muted))]),
            ]),
            Text(a.message, style: context.text(14, colour: c.ink2)),
            Wrap(spacing: 8, runSpacing: 8, children: [
              if (a.status == 'CHOSEN' && a.commissionId != null)
                Button('Open the commission', small: true, onTap: () => context.open('/commissions/${a.commissionId}'))
              else if (job.status == 'OPEN')
                Button('Choose', small: true, onTap: () => _choose(context, ref, a)),
              Button('See their work', small: true, kind: Btn.soft, onTap: () => context.open('/@${a.artist!.username}')),
            ]),
          ]),
        ),
    ]);
  }
}
