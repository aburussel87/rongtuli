import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/pricing.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/data.dart';
import '../auth/gate.dart';
import '../jobs/data.dart';
import '../studio/data.dart';
import 'days_picker.dart';

const _kinds = [
  ('ARTWORK', 'An artwork', 'Feed and Explore', TIcons.images, Charge.artworkDay),
  ('PROFILE', 'My profile', 'Feed and Explore', TIcons.user, Charge.profileDay),
  ('JOB', 'A job I posted', 'Feed and Jobs', TIcons.briefcase, Charge.jobDay),
];

/// Promotes something of my own. It is already on Tulio, so it starts at once.
class PromoteForm extends ConsumerStatefulWidget {
  const PromoteForm(this.pricing, {super.key});
  final Pricing pricing;

  @override
  ConsumerState<PromoteForm> createState() => _PromoteFormState();
}

class _PromoteFormState extends ConsumerState<PromoteForm> with Acting {
  String? _kindPicked, _target;
  int _days = 7;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final asked = GoRouterState.of(context).uri.queryParameters;
    final kind = _kindPicked ?? (asked['job'] != null ? 'JOB' : 'ARTWORK');
    final charge = _kinds.firstWhere((k) => k.$1 == kind).$5;

    final works = ref.watch(myArtworksProvider('PUBLISHED'));
    // Opened from an artwork's Promote button: it may be older than the newest ones.
    final older = asked['artwork'] == null ? null : ref.watch(artworkProvider(asked['artwork']!));
    final jobs = ref.watch(myJobsProvider);
    final options = switch (kind) {
      'ARTWORK' => {
          if (older?.value case final a? when a.isOwner && a.status == 'PUBLISHED' && !a.isMature) a.id: a.title,
          for (final a in works.value?.items ?? const []) if (!a.isMature) a.id: a.title,
        },
      'JOB' => {for (final j in jobs.value?.posted ?? const []) if (j.acceptsApplications) j.id: j.title},
      _ => const <String, String>{},
    }.cast<String, String>();
    final loading = (kind == 'ARTWORK' && ((works.isLoading && !works.hasValue) || (older?.isLoading ?? false) && !older!.hasValue)) || (kind == 'JOB' && jobs.isLoading && !jobs.hasValue);
    final wanted = _target ?? asked['job'] ?? asked['artwork'];
    final chosen = options.containsKey(wanted) ? wanted : options.keys.firstOrNull;

    void send() => requireAdult(context, ref, () => act(done: 'Your promotion is running', changes: ['promotions'], () => ref.read(apiProvider).post<Object?>('/promotions', {'kind': kind, 'days': _days, if (kind != 'PROFILE') 'targetId': chosen})));

    Widget choice((String, String, String, TulioIcon, Charge) k) {
      final on = k.$1 == kind;
      return Tap(
        label: '${k.$2}, ${k.$3}',
        selected: on,
        radius: 16,
        onTap: () => setState(() {
          _kindPicked = k.$1;
          _target = null;
        }),
        builder: (context, hover, _) => Container(
          padding: EdgeInsets.all(context.isWide ? 16 : 10),
          decoration: BoxDecoration(color: on ? c.primarySoft : (hover ? c.surface2 : null), borderRadius: BorderRadius.circular(16)),
          foregroundDecoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: on ? c.main : c.line, width: on ? 2 : 1)),
          child: ExcludeSemantics(
            child: Column(spacing: 4, children: [
              Ico(k.$4, size: 24, colour: c.primaryText),
              Text(k.$2, textAlign: TextAlign.center, style: context.text(context.isWide ? 14 : 13, weight: 700, height: 1.25)),
              Text(k.$3, textAlign: TextAlign.center, style: context.text(context.isWide ? 12 : 11, colour: c.muted)),
            ]),
          ),
        ),
        child: const SizedBox(),
      );
    }

    return Stacked(gap: 20, [
      Field(group: true, label: 'What do you want more people to see?', child: Grid(columns: 3, gap: context.isWide ? 12 : 8, children: [for (final k in _kinds) choice(k)])),
      if (kind != 'PROFILE')
        if (options.isNotEmpty)
          Field(label: kind == 'ARTWORK' ? 'Which artwork?' : 'Which job?', child: Select<String>(label: 'Which one?', value: chosen!, options: options, onChanged: (v) => setState(() => _target = v)))
        else if (loading)
          const Center(child: Loader(small: true))
        else
          Text(kind == 'ARTWORK' ? 'You have no published artwork to promote yet.' : 'You have no open job to promote.', style: context.text(14, colour: c.muted)),
      DaysPicker(days: _days, day: widget.pricing.cost(charge), onChanged: (d) => setState(() => _days = d)),
      Align(alignment: Alignment.centerLeft, child: Button('Start promotion', busy: busy, onTap: loading || (kind != 'PROFILE' && chosen == null) ? null : send)),
    ]);
  }
}
