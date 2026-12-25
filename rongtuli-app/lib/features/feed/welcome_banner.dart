import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/motion/paint_ribbon.dart';
import '../../widgets/ui/button.dart';

/// What Tulio is, for visitors who are not signed in. The paint follows the mouse or finger.
class WelcomeBanner extends StatelessWidget {
  const WelcomeBanner({super.key});

  @override
  Widget build(BuildContext context) {
    final wide = context.isWide;
    const clear = Color(0x00000000), solid = Color(0xFF000000);
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(color: night, borderRadius: BorderRadius.circular(cardRadius), boxShadow: context.c.softShadow),
      child: PaintRibbon(
        // Kept clear of the words: under them on phones, beside them on wider screens.
        fade: wide
            ? const LinearGradient(colors: [clear, clear, solid, solid], stops: [0, 0.48, 0.72, 1])
            : const LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [clear, clear, solid, solid], stops: [0, 0.58, 0.74, 1]),
        child: Padding(
          padding: wide ? const EdgeInsets.all(32) : const EdgeInsets.fromLTRB(24, 24, 24, 128),
          child: SizedBox(
            width: double.infinity,
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('Make it.\nShow it.\nSell it.', style: context.title(wide ? 44 : 32, weight: 800, colour: Colors.white).copyWith(height: 1.05)),
              const SizedBox(height: 16),
              ConstrainedBox(
                constraints: BoxConstraints(maxWidth: wide ? 290 : double.infinity),
                child: Text('A home for independent artists. Share your work, sell originals and prints, and take commissions from people who love what you make.',
                    style: context.text(14, colour: Colors.white.withValues(alpha: 0.8), height: 1.6)),
              ),
              const SizedBox(height: 20),
              Wrap(spacing: 8, runSpacing: 8, children: [
                Button('Join Tulio', kind: Btn.white, onTap: () => context.open('/signup')),
                Button('Explore art', kind: Btn.glass, onTap: () => context.open('/explore')),
              ]),
            ]),
          ),
        ),
      ),
    );
  }
}
