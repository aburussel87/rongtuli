import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/ambient.dart';
import '../../widgets/icons.dart';
import '../../widgets/logo/logo.dart';
import '../../widgets/ui/ui.dart';

/// Paying has nothing around it but the way back.
class CheckoutShell extends StatelessWidget {
  const CheckoutShell({super.key, required this.child});
  final Widget child;

  static const _lock = TulioIcon('<rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" />');

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final pad = context.isWide ? 24.0 : 16.0;
    Widget centred(Widget child) => Center(heightFactor: 1, child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 1024), child: child));
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: Stack(children: [
        const Positioned.fill(child: Ambient()),
        Column(children: [
          Container(
            padding: EdgeInsets.fromLTRB(pad, MediaQuery.paddingOf(context).top, pad, 0),
            decoration: BoxDecoration(color: c.surface.withValues(alpha: 0.8), border: Border(bottom: BorderSide(color: c.line))),
            child: centred(SizedBox(
              height: 64,
              child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                Row(spacing: 8, children: [
                  // Phones have no "Back to cart": the arrow does it.
                  if (!context.isWide) IconTap(label: 'Back', onTap: () => context.back('/cart'), child: const Ico(TIcons.arrowLeft)),
                  const Logo(),
                ]),
                Row(spacing: 8, children: [Ico(_lock, size: 16, stroke: 2, colour: c.muted), Text('Secure checkout', style: context.text(14, weight: 600, colour: c.muted))]),
                if (context.isWide) TextLink('Back to cart', onTap: () => context.go('/cart')),
              ]),
            )),
          ),
          Expanded(
            child: SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(pad, 24, pad, 64),
              child: SafeArea(top: false, child: centred(child)),
            ),
          ),
        ]),
      ]),
    );
  }
}
