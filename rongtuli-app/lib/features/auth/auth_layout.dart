import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/logo/logo.dart';
import '../../widgets/ui/button.dart';
import 'auth_showcase.dart';

/// Around signing in, joining and welcome: the form in its box, beside the showcase on laptops.
class AuthLayout extends StatelessWidget {
  const AuthLayout({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final wide = context.isWide;
    final laptop = context.isLaptop;
    final gap = laptop ? 32.0 : (wide ? 24.0 : 12.0);
    final box = Container(
      width: double.infinity,
      constraints: const BoxConstraints(maxWidth: 430),
      padding: EdgeInsets.all(wide ? 36 : 24),
      decoration: BoxDecoration(
        color: c.surface.withValues(alpha: 0.9),
        borderRadius: BorderRadius.circular(32),
        border: Border.all(color: c.line),
        boxShadow: const [BoxShadow(color: Color(0x553D36D8), blurRadius: 80, spreadRadius: -40, offset: Offset(0, 30))],
      ),
      child: child,
    );
    Widget link(String label, String path) => TextLink(label, size: 12, weight: 400, colour: c.muted, onTap: () => context.open(path));
    final foot = Row(mainAxisAlignment: MainAxisAlignment.center, spacing: 8, children: [
      link('Help', '/help'),
      Text('·', style: context.text(12, colour: c.muted)),
      link('Privacy', '/legal/privacy'),
      Text('·', style: context.text(12, colour: c.muted)),
      link('Back to Tulio', '/'),
    ]);
    final form = LayoutBuilder(
      builder: (context, space) => SingleChildScrollView(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: space.maxHeight),
          child: IntrinsicHeight(
            child: Column(children: [
              if (!laptop) const Padding(padding: EdgeInsets.only(bottom: 20), child: _PhoneTop()),
              const Spacer(),
              box,
              const Spacer(),
              const SizedBox(height: 24),
              foot,
            ]),
          ),
        ),
      ),
    );
    Widget glow(Color colour) => IgnorePointer(child: DecoratedBox(decoration: BoxDecoration(gradient: RadialGradient(colors: [colour, colour.withValues(alpha: 0)])), child: const SizedBox.square(dimension: 640)));
    return Scaffold(
      backgroundColor: c.page,
      resizeToAvoidBottomInset: false,
      body: Stack(children: [
        Positioned(right: -220, top: -220, child: glow(c.primarySoft)),
        Positioned(left: -220, bottom: -240, child: glow(c.badSoft.withValues(alpha: 0.8))),
        SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 1152),
              child: Padding(
                padding: EdgeInsets.all(gap),
                child: laptop ? Row(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 40, children: [const Expanded(flex: 21, child: AuthShowcase()), Expanded(flex: 20, child: form)]) : form,
              ),
            ),
          ),
        ),
      ]),
    );
  }
}

class _PhoneTop extends StatelessWidget {
  const _PhoneTop();

  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(28),
        child: ColoredBox(
          color: night,
          child: Stack(children: [
            const Positioned.fill(child: AuthGlow()),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
              child: SizedBox(
                width: double.infinity,
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
                  const Logo(size: 18, colour: Colors.white),
                  Text('A home for independent artists.', style: context.text(14, colour: Colors.white.withValues(alpha: 0.75))),
                ]),
              ),
            ),
          ]),
        ),
      );
}
