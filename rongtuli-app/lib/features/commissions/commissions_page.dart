import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/ui/ui.dart';
import 'commission_list.dart';
import 'data.dart';

/// Pieces I asked artists to make.
class CommissionsPage extends ConsumerWidget {
  const CommissionsPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final group = GoRouterState.of(context).uri.queryParameters['group'] ?? 'active';
    return PageBody(
      onRefresh: () => ref.refresh(commissionsProvider((making: false, group: group)).future),
      slivers: [
        SliverToBoxAdapter(
          child: PageHeader(title: 'My commissions', note: "Pieces you've asked artists to make for you.", action: TextLink("Commissions you're making →", onTap: () => context.open('/studio/commissions'))),
        ),
        ...commissionSlivers(context, ref, making: false, group: group, onGroup: (g) => context.go('/commissions?group=$g')),
      ],
    );
  }
}
