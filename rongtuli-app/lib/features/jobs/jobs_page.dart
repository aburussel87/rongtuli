import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/nav.dart';
import '../../core/session.dart';
import '../../core/theme/screen.dart';
import '../../layout/nav_links.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../posting/words.dart';
import '../promotions/placements.dart';
import '../promotions/promoted_card.dart';
import 'data.dart';
import 'job_card.dart';
import 'models.dart';

/// Every job artists can apply to, and for members what they posted and applied to.
class JobsPage extends ConsumerStatefulWidget {
  const JobsPage({super.key});

  @override
  ConsumerState<JobsPage> createState() => _JobsPageState();
}

class _JobsPageState extends ConsumerState<JobsPage> {
  final _text = TextEditingController();
  Timer? _typing;
  JobQuery _query = (q: '', category: '', form: '', sort: 'newest');

  @override
  void dispose() {
    _typing?.cancel();
    _text.dispose();
    super.dispose();
  }

  void _search(String text) {
    _typing?.cancel();
    _typing = Timer(const Duration(milliseconds: 300), () => setState(() => _query = (q: text.trim(), category: _query.category, form: _query.form, sort: _query.sort)));
  }

  @override
  Widget build(BuildContext context) {
    final member = ref.watch(meProvider) != null;
    final tab = member ? GoRouterState.of(context).uri.queryParameters['tab'] ?? 'board' : 'board';
    void post() => context.open(member ? '/jobs/new' : loginFor('/jobs/new'));
    return PageBody(
      onRefresh: () => tab == 'board' ? ref.refresh(jobBoardProvider(_query).future) : ref.refresh(myJobsProvider.future),
      slivers: [
        SliverToBoxAdapter(
          child: PageHeader(title: 'Jobs', note: 'Describe the art you need for free, and let artists come to you.', guide: '/learn/jobs', action: Button('Post a job', small: true, icon: const Ico(TIcons.pencil, size: 16), onTap: post)),
        ),
        if (member)
          SliverToBoxAdapter(
            child: Tabs<String>(
              tabs: const [TabItem('board', 'Open jobs', TIcons.search), TabItem('posted', 'My posts', TIcons.briefcase), TabItem('applied', 'My applications', TIcons.upload)],
              value: tab,
              onChanged: (v) => context.go(v == 'board' ? '/jobs' : '/jobs?tab=$v'),
            ),
          ),
        ...(tab == 'board' ? _board(context, post) : [SliverToBoxAdapter(child: _mine(context, tab, post))]),
      ],
    );
  }

  List<Widget> _board(BuildContext context, VoidCallback post) {
    final provider = jobBoardProvider(_query);
    final list = ref.watch(provider);
    final placed = ref.watch(placementsProvider((placement: 'jobs', q: _query.q, category: _query.category))).value ?? const <Placement>[];
    final promoted = _query.form.isEmpty ? placed : [...placed.where((p) => p.job?.form?.code == _query.form)];
    final shown = {for (final p in promoted) p.job?.id};
    final jobs = [...?list.value?.items.where((j) => !shown.contains(j.id))];
    final filtered = _query.q.isNotEmpty || _query.category.isNotEmpty || _query.form.isNotEmpty;
    final search = TextBox(controller: _text, label: 'Search jobs', hint: 'Search jobs', action: TextInputAction.search, onChanged: _search);
    final kind = Select<String>(label: 'Category', value: _query.category, options: {'': 'All kinds', ...categoryLabel}, onChanged: (v) => setState(() => _query = (q: _query.q, category: v, form: _query.form, sort: _query.sort)));
    final sort = Select<String>(
      label: 'Sort',
      value: _query.sort,
      options: const {'newest': 'Newest', 'budget': 'Highest budget', 'deadline': 'Closing soon'},
      onChanged: (v) => setState(() => _query = (q: _query.q, category: _query.category, form: _query.form, sort: v)),
    );
    final forms = Wrap(spacing: 8, runSpacing: 8, children: [
      for (final form in const [null, ...WorkForm.values])
        FilterChoice(
          form?.label ?? 'All',
          lead: form == null ? null : Ico(form.icon, size: 16, colour: _query.form == form.code ? Colors.white : null),
          on: _query.form == (form?.code ?? ''),
          onTap: () => setState(() => _query = (q: _query.q, category: _query.category, form: form?.code ?? '', sort: _query.sort)),
        ),
    ]);
    return [
      SliverToBoxAdapter(
        child: Padding(
          padding: const EdgeInsets.only(bottom: 20),
          child: Stacked(gap: 12, [
            context.isWide
              ? Row(spacing: 8, children: [Expanded(child: search), SizedBox(width: 176, child: kind), SizedBox(width: 176, child: sort)])
              : Stacked(gap: 8, [search, Row(spacing: 8, children: [Expanded(child: kind), Expanded(child: sort)])]),
            forms,
          ]),
        ),
      ),
      if (!list.hasValue)
        SliverToBoxAdapter(child: Loaded(list, loader: const Skeleton(Shape.jobs), retry: () => ref.invalidate(provider), builder: (_) => const SizedBox()))
      else if (jobs.isEmpty && promoted.isEmpty)
        SliverToBoxAdapter(
          child: Empty(title: filtered ? 'No jobs match' : 'No open jobs yet', body: filtered ? 'Try another word or kind of art.' : 'Need something drawn or painted? Posting is free.', action: Button('Post a job', onTap: post)),
        )
      else
        SliverList.separated(
          itemCount: promoted.length + jobs.length,
          separatorBuilder: (_, _) => const SizedBox(height: 16),
          itemBuilder: (context, i) => i < promoted.length ? PromotedCard(promoted[i], wide: true) : JobCard(jobs[i - promoted.length]),
        ),
      LoadMore(list: list.value, onMore: ref.read(provider.notifier).loadMore),
    ];
  }

  Widget _mine(BuildContext context, String tab, VoidCallback post) => Loaded(
        ref.watch(myJobsProvider),
        loader: const Skeleton(Shape.jobs),
        retry: () => ref.invalidate(myJobsProvider),
        builder: (({List<Job> posted, List<Application> applied}) mine) {
          if (tab == 'posted') {
            return mine.posted.isEmpty
                ? Empty(title: 'You haven’t posted a job', body: 'Describe what you need, set a budget, and artists apply.', action: Button('Post a job', onTap: post))
                : Stacked([for (final j in mine.posted) JobCard(j)]);
          }
          return mine.applied.isEmpty
              ? Empty(title: 'No applications yet', body: 'Find a job that fits you and send your offer.', action: Button('See open jobs', onTap: () => context.go('/jobs')))
              : Stacked([for (final a in mine.applied) JobCard(a.job!, badge: a.pill)]);
        },
      );
}
