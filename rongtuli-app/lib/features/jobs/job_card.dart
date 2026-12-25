import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import 'models.dart';

/// One job in a list.
class JobCard extends StatelessWidget {
  const JobCard(this.job, {super.key, this.onOpen});
  final Job job;
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Tap(
      onTap: () {
        onOpen?.call();
        context.open('/jobs/${job.id}');
      },
      child: TulioCard(
        padding: const EdgeInsets.all(16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(job.title, style: context.title(17)),
          const SizedBox(height: 6),
          Text(job.description, maxLines: 2, overflow: TextOverflow.ellipsis, style: context.text(14, colour: c.ink2)),
          const SizedBox(height: 12),
          Text('${money(job.budgetMinCents)} – ${money(job.budgetMaxCents)}  ·  Apply by ${dateText(job.deadline)}', style: context.text(13, weight: 600)),
          Container(height: 1, margin: const EdgeInsets.symmetric(vertical: 12), color: c.line),
          Row(spacing: 8, children: [
            Avatar(name: job.poster.displayName, username: job.poster.username, url: job.poster.avatarUrl, size: 22),
            Expanded(
              child: Text('${job.poster.displayName} · ${categoryLabel[job.category]} · ${timeAgo(job.createdAt)}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: c.muted)),
            ),
          ]),
        ]),
      ),
    );
  }
}
