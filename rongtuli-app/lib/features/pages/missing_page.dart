import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../layout/page_body.dart';
import '../../widgets/ui/ui.dart';

class MissingPage extends StatelessWidget {
  const MissingPage({super.key});

  @override
  Widget build(BuildContext context) =>
      PageBody.of(child: Empty(title: 'Page not found', body: 'The link may be old, or the page was removed.', action: Button('Back to feed', onTap: () => context.open('/'))));
}
