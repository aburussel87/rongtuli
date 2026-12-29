import 'package:material_ui/material_ui.dart';

import '../core/nav.dart';
import '../core/theme/theme.dart';
import '../widgets/ui/tap.dart';

class FooterLinks extends StatelessWidget {
  const FooterLinks({super.key, this.onNavigate});
  final VoidCallback? onNavigate;

  static const _links = [
    ('/about', 'About'),
    ('/help', 'Help'),
    ('/pricing', 'Pricing'),
    ('/learn/delivery', 'How it works'),
    ('/legal/protect', 'Tulio Protect'),
    ('/legal/licensing', 'Licensing'),
    ('/legal/terms', 'Terms'),
    ('/legal/privacy', 'Privacy'),
  ];

  @override
  Widget build(BuildContext context) => Wrap(runSpacing: 3, children: [
        for (final (i, (path, label)) in _links.indexed)
          Tap(
            onTap: () {
              onNavigate?.call();
              context.open(path);
            },
            builder: (context, hover, _) => Text('$label${i < _links.length - 1 ? ' · ' : ''}', style: context.text(12, colour: hover ? context.c.ink : context.c.muted)),
            child: const SizedBox(),
          ),
      ]);
}
