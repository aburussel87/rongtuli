import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/pricing.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/icons.dart';
import '../../widgets/paint_steps.dart';
import '../../widgets/questions.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../pages/missing_page.dart';

/// The website's texts: `node tool/sync_content.mjs` copies them.
final learnProvider = FutureProvider<Json>((_) async => jsonDecode(await rootBundle.loadString('assets/content/learn.json')) as Json);

const _icons = {'box': TIcons.box, 'brush': TIcons.brush, 'check': TIcons.check, 'home': TIcons.home, 'key': TIcons.keyIcon, 'lock': TIcons.lock, 'pencil': TIcons.pencil, 'reply': TIcons.reply, 'shield': TIcons.shield, 'star': TIcons.star, 'truck': TIcons.truck};
const _tabIcons = {'delivery': TIcons.truck, 'ownership': TIcons.keyIcon, 'jobs': TIcons.briefcase};

/// How delivery works, how a digital original changes owner, and how jobs and commissions go: step by step, for both sides, with questions.
class LearnPage extends ConsumerWidget {
  const LearnPage(this.slug, {super.key});
  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!_tabIcons.containsKey(slug)) return const MissingPage();
    return PageBody.of(
      child: Loaded(ref.watch(learnProvider), loader: const Skeleton.of([Shape.header, Shape.text]), builder: (Json all) => Loaded(ref.watch(pricingProvider), loader: const Skeleton.of([Shape.header, Shape.text]), retry: () => ref.invalidate(pricingProvider), builder: (Pricing p) => _lesson(context, all, p))),
    );
  }

  Widget _lesson(BuildContext context, Json all, Pricing p) {
    final page = all[slug] as Json;
    final steps = Panel(title: 'Step by step', gap: 20, children: [
      PaintSteps([for (final s in (page['steps'] as List).cast<Json>()) (_icons[s['icon']]!, s['title'] as String, (s['text'] as String).replaceAll('{days}', count(p.autoConfirmDays, 'day')))]),
    ]);
    final sides = [
      for (final s in (page['sides'] as List).cast<Json>()) Panel(title: s['title'] as String, gap: 12, children: [Bullets((s['points'] as List).cast())]),
    ];
    return Stacked([
      PageHeader(title: page['title'] as String, note: page['summary'] as String, icon: _tabIcons[slug]),
      SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(spacing: 8, children: [
          for (final MapEntry(:key, :value) in all.entries) FilterChoice((value as Json)['tab'] as String, lead: Ico(_tabIcons[key]!, size: 16, colour: key == slug ? Colors.white : null), on: key == slug, onTap: () => context.replace('/learn/$key')),
        ]),
      ),
      if (context.isLaptop)
        Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 24, children: [Expanded(flex: 6, child: steps), Expanded(flex: 5, child: Stacked(gap: 24, sides))])
      else
        ...[steps, ...sides],
      Text('Questions', style: context.title(18)),
      Questions([for (final q in (page['faq'] as List).cast<List<Object?>>()) (q[0]! as String, q[1]! as String)]),
    ]);
  }
}
