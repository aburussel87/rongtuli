import 'package:material_ui/material_ui.dart';

import '../core/theme/theme.dart';
import 'footer_links.dart';
import 'side_nav.dart';

/// Laptops: the navbar, always on screen. Phones open the same links from the header's menu button.
class SidePanel extends StatelessWidget {
  const SidePanel({super.key});

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Container(
      width: 228,
      margin: const EdgeInsets.symmetric(vertical: 24),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(cardRadius), border: Border.all(color: c.line), boxShadow: c.softShadow),
      child: const CustomScrollView(slivers: [
        SliverPadding(padding: EdgeInsets.all(10), sliver: SliverToBoxAdapter(child: SideNav())),
        SliverFillRemaining(hasScrollBody: false, child: Align(alignment: Alignment.bottomLeft, child: Padding(padding: EdgeInsets.fromLTRB(18, 6, 18, 16), child: FooterLinks()))),
      ]),
    );
  }
}
