import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/data/json.dart';
import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/questions.dart';
import '../../widgets/ui/ui.dart';
import '../learn/learn_page.dart' show learnProvider;

/// The questions people have before they post or send. The guide has all of them.
const _asked = ['When do I pay, and when does the artist get it?', 'How is the time counted?', 'What if it isn’t finished in time?', 'How does a case work?', 'Can I cancel?'];

class PostingQuestions extends ConsumerWidget {
  const PostingQuestions({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final all = ((ref.watch(learnProvider).value?['jobs'] as Json?)?['faq'] as List? ?? const []).cast<List<Object?>>();
    return Stacked(gap: 12, [
      Wrap(alignment: WrapAlignment.spaceBetween, crossAxisAlignment: WrapCrossAlignment.center, spacing: 8, children: [
        Text('Good to know', style: context.title(20)),
        TextLink('How it all works', onTap: () => context.open('/learn/jobs')),
      ]),
      Questions([for (final q in all) if (_asked.contains(q[0])) (q[0]! as String, q[1]! as String)]),
    ]);
  }
}
