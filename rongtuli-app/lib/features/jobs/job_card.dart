import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_paint.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../posting/days.dart';
import '../posting/words.dart';
import 'models.dart';

/// One job in a list. `badge` replaces its status.
class JobCard extends StatelessWidget {
  const JobCard(this.job, {super.key, this.badge, this.onOpen});
  final Job job;
  final Pill? badge;
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Tap(
      radius: cardRadius,
      onTap: () {
        onOpen?.call();
        context.open('/jobs/${job.id}');
      },
      builder: (context, hover, _) => TulioCard(
        padding: EdgeInsets.all(context.isWide ? 20 : 16),
        child: Stacked(gap: 0, [
          Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [Expanded(child: Text(job.title, style: context.title(context.isWide ? 18 : 16, colour: hover ? c.primaryText : null))), badge ?? job.pill]),
          const SizedBox(height: 6),
          Text(job.description, maxLines: 2, overflow: TextOverflow.ellipsis, style: context.text(14, colour: c.ink2)),
          const SizedBox(height: 12),
          JobFacts(job),
          Container(height: 1, margin: const EdgeInsets.symmetric(vertical: 12), color: c.line),
          Row(spacing: 8, children: [
            Avatar(name: job.poster.displayName, username: job.poster.username, url: job.poster.avatarUrl, size: 22),
            Expanded(child: Text('${job.poster.displayName} · ${categoryLabel[job.category]} · ${timeAgo(job.createdAt)}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: c.muted))),
          ]),
        ]),
      ),
      child: const SizedBox(),
    );
  }
}

/// What an artist wants to know before applying: budget, time left and competition.
class JobFacts extends StatelessWidget {
  JobFacts(Job job, {super.key})
      : form = job.form,
        lowest = job.budgetMinCents,
        highest = job.budgetMaxCents,
        until = job.deadline,
        neededBy = job.neededBy,
        applied = job.applicationCount,
        spots = job.acceptsApplications ? job.openSpots : null;

  /// Of a job that isn't posted yet.
  const JobFacts.of({super.key, required this.form, required this.lowest, required this.highest, required this.until, required this.neededBy, required this.spots}) : applied = 0;

  final WorkForm? form;
  final int lowest, highest, applied;
  final DateTime until;
  final DateTime? neededBy;

  /// Null: it takes no more offers.
  final int? spots;

  @override
  Widget build(BuildContext context) {
    final left = daysTo(until);
    final paint = PagePaint.of(context);
    Widget fact(TulioIcon icon, String text, {bool bold = false}) => Row(mainAxisSize: MainAxisSize.min, spacing: 6, children: [
          Ico(icon, size: 16, colour: paint),
          Flexible(child: Text(text, style: context.text(13, weight: bold ? 700 : 400, colour: context.c.ink2))),
        ]);
    return Wrap(spacing: 20, runSpacing: 6, children: [
      fact(TIcons.wallet, lowest == highest ? money(lowest) : '${money(lowest)} to ${money(highest)}', bold: true),
      if (form case final form?) fact(form.icon, form.label),
      fact(TIcons.calendar, spots == null ? 'Until ${dateText(until)}' : (left <= 0 ? 'Last day to apply' : '${count(left, 'day')} left')),
      if (neededBy != null) fact(TIcons.clock, 'Needed by ${dateText(neededBy)}'),
      fact(TIcons.user, '${count(applied, 'artist')} applied${spots == null ? '' : ' · ${count(spots!, 'spot')} left'}'),
    ]);
  }
}
