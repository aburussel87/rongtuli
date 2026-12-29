import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/pricing.dart';
import '../../core/session.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';

class AboutPage extends ConsumerWidget {
  const AboutPage({super.key});

  static List<(String, String)> _points(Pricing p) => [
        ('Honest about AI', 'AI-generated art is always labelled, and uploads can be checked before they go public.'),
        ('Artists keep their rights', 'Posting or selling never transfers copyright, and we never train AI on your work.'),
        ('Fair, simple fees', 'Buying is free, and so are an artist’s first ${p.freeArtworks} artworks. The artist plan, for everything beyond that, is ${p.planPrice}. ${p.feeSentence}'),
        ('Protected payments', 'With Tulio Protect we hold the buyer’s payment and release it to the artist when the buyer confirms the piece.'),
      ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.c;
    final wide = context.isWide;
    return PageBody.of(
      child: Stacked(gap: 0, [
        Text('ABOUT TULIO', style: context.text(12, weight: 700, colour: c.primaryText, spacing: 0.1)),
        const SizedBox(height: 8),
        Semantics(header: true, child: Text('A home for independent artists.', style: context.title(wide ? 48 : 32))),
        const SizedBox(height: 16),
        ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 672),
          child: Stacked(gap: 12, [
            Text('Tulio is an online marketplace and community for independent artists, based in Bangladesh and open to artists and art lovers everywhere.', style: context.text(18, colour: c.ink2)),
            Text('Artists share their work with people who love it, sell paintings, prints and digital originals, and take commissions, all in one place. AI-generated art is always labelled.', style: context.text(16, colour: c.ink2)),
          ]),
        ),
        const SizedBox(height: 24),
        Wrap(spacing: 8, runSpacing: 8, children: [
          if (ref.watch(meProvider) == null) Button('Join free', onTap: () => context.open('/signup')),
          Button('Explore art', kind: Btn.soft, onTap: () => context.open('/explore')),
        ]),
        const SizedBox(height: 32),
        Loaded(
          ref.watch(pricingProvider),
          loader: const Skeleton(Shape.tiles),
          retry: () => ref.invalidate(pricingProvider),
          builder: (Pricing p) => Grid(columns: wide ? 2 : 1, children: [for (final (title, text) in _points(p)) Panel(title: title, gap: 8, children: [Text(text, style: context.text(16, colour: c.ink2))])]),
        ),
      ]),
    );
  }
}
