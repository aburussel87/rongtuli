import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/config.dart';
import '../../core/nav.dart';
import '../../layout/nav_links.dart';
import '../../layout/page_body.dart';
import '../../widgets/ui/ui.dart';

/// A page of the website that isn't in the app yet.
class ComingPage extends StatelessWidget {
  const ComingPage({super.key});

  @override
  Widget build(BuildContext context) {
    final uri = GoRouterState.of(context).uri;
    return PageBody.of(
      child: Empty(
        title: '${sectionOf(uri.path)?.label ?? 'This page'} is coming to the app',
        body: 'Until then you can use it on the website.',
        action: Button('Open on the website', onTap: () => openOutside('${Config.siteUrl}$uri')),
      ),
    );
  }
}
