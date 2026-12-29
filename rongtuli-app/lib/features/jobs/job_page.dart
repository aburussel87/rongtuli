import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/live/topics.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../layout/nav_links.dart';
import '../../layout/page_body.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../protect/deal_here.dart';
import '../reports/report_button.dart';
import 'applicants.dart';
import 'apply_form.dart';
import 'data.dart';
import 'job_card.dart';
import 'models.dart';

/// Does something with a job and says it worked. An error is left to whoever asked.
Future<void> jobStep(WidgetRef ref, String id, String step, String done, [Json? body]) async {
  final (toasts, jobs, plan) = (ref.read(toastsProvider.notifier), ref.read(topicProvider('jobs').notifier), ref.read(topicProvider('plan').notifier));
  await ref.read(apiProvider).post<Object?>('/jobs/$id/$step', body);
  jobs.changed();
  plan.changed();
  toasts.good(done);
}

/// One job, for its poster and for artists.
class JobPage extends ConsumerWidget {
  const JobPage(this.id, {super.key});
  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => PageBody.of(
        onRefresh: () => ref.refresh(jobProvider(id).future),
        child: Loaded(ref.watch(jobProvider(id)), loader: const Skeleton(Shape.detail), retry: () => ref.invalidate(jobProvider(id)), builder: (JobDetail job) => _job(context, ref, job)),
      );

  Widget _job(BuildContext context, WidgetRef ref, JobDetail job) {
    final c = context.c;
    final by = job.poster;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const BackLink('Jobs', to: '/jobs'),
      TitleRow(title: job.title, under: Text('${categoryLabel[job.category]} · posted ${dateText(job.createdAt)}', style: context.text(14, colour: c.muted)), state: job.pill),
      const SizedBox(height: 24),
      TwoColumns(
        main: Stacked(gap: 24, [
          Panel(children: [JobFacts(job), Container(height: 1, color: c.line), Text(job.description, style: context.text(16, colour: c.ink2))]),
          if (job.isPoster) Applicants(job),
        ]),
        side: Stacked(gap: 24, [
          PersonCard(name: by.displayName, username: by.username, avatarUrl: by.avatarUrl, note: job.isPoster ? 'You posted this' : 'Posted this job'),
          if (job.isPoster) _PosterTools(job) else _artist(context, ref, job),
          const DealHere(),
          if (!job.isPoster) Align(alignment: Alignment.centerLeft, child: ReportButton(ReportTarget.job, job.id, label: 'Report this job')),
        ]),
      ),
    ]);
  }

  Widget _artist(BuildContext context, WidgetRef ref, JobDetail job) {
    if (job.myApplication case final mine?) return _MyOffer(job, mine);
    if (!job.acceptsApplications) return Panel(children: [Text('This job doesn’t take new offers.', style: context.text(14, colour: context.c.muted))]);
    if (ref.watch(meProvider) == null) return Button('Log in to apply', wide: true, onTap: () => context.open(loginFor('/jobs/${job.id}')));
    return ApplyForm(job);
  }
}

class _PosterTools extends ConsumerStatefulWidget {
  const _PosterTools(this.job);
  final JobDetail job;

  @override
  ConsumerState<_PosterTools> createState() => _PosterToolsState();
}

class _PosterToolsState extends ConsumerState<_PosterTools> with Acting {
  @override
  Widget build(BuildContext context) {
    final job = widget.job;
    if (job.status == 'REMOVED') return Panel(children: [Text('Moderators removed this job${job.removedNote == null ? '.' : ': ${job.removedNote}'}', style: context.text(14))]);
    final open = job.status == 'OPEN';
    if (!open && !job.canReopen) return const SizedBox.shrink();
    return Panel(gap: 12, children: [
      Text(open ? 'Closing stops new offers. You can open it again until its last day.' : 'Put this job back on the board to get more offers.', style: context.text(14, colour: context.c.ink2)),
      Button(open ? 'Close job' : 'Reopen job', kind: Btn.soft, wide: true, busy: busy, onTap: () => act(() => jobStep(ref, job.id, open ? 'close' : 'reopen', open ? 'Job closed' : 'Back on the board'))),
      if (job.acceptsApplications) Button('Promote this job', kind: Btn.ghost, wide: true, onTap: () => context.open('/studio/promote?job=${job.id}')),
    ]);
  }
}

class _MyOffer extends ConsumerStatefulWidget {
  const _MyOffer(this.job, this.mine);
  final JobDetail job;
  final Application mine;

  @override
  ConsumerState<_MyOffer> createState() => _MyOfferState();
}

class _MyOfferState extends ConsumerState<_MyOffer> with Acting {
  @override
  Widget build(BuildContext context) {
    final (job, mine) = (widget.job, widget.mine);
    return Panel(gap: 12, children: [
      Row(children: [Expanded(child: Text('Your offer', style: context.title(20))), mine.pill]),
      Text('${money(mine.priceCents)}, finished by ${dateText(mine.dueDate)}', style: context.text(14, weight: 600)),
      Text(mine.message, style: context.text(14, colour: context.c.ink2)),
      if (mine.commissionId != null) Button('Open the commission', wide: true, onTap: () => context.open('/commissions/${mine.commissionId}')),
      if (mine.status == 'SENT' && job.status == 'OPEN') Button('Withdraw offer', kind: Btn.ghost, wide: true, busy: busy, onTap: () => act(() => jobStep(ref, job.id, 'withdraw', 'Application withdrawn'))),
    ]);
  }
}
