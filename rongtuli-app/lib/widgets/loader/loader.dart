import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import 'ring.dart';
import 'spinner.dart';

export 'spinner.dart';

/// Small waits: a button that works, more of a list, a file. Pages and lists show their shape instead:
/// widgets/skeleton.
///   ring.dart  the turning ring      spinner.dart  the small one for buttons
class Loader extends StatelessWidget {
  const Loader({super.key, this.small = false, this.label = 'Loading'});
  final bool small;
  final String label;

  @override
  Widget build(BuildContext context) => Semantics(
        label: label,
        child: TweenAnimationBuilder(
          tween: Tween<double>(begin: 0, end: 1),
          duration: const Duration(milliseconds: 250),
          builder: (_, v, child) => Opacity(opacity: v, child: child),
          child: Ring(size: small ? 28 : 44, colour: context.c.primaryText),
        ),
      );
}

/// While one card or panel of a page is loading.
class SectionLoader extends StatelessWidget {
  const SectionLoader({super.key, this.label = 'Loading'});
  final String label;

  @override
  Widget build(BuildContext context) => Padding(padding: const EdgeInsets.symmetric(vertical: 24), child: Center(child: Loader(small: true, label: label)));
}

/// A button's content: shows the spinner while its action runs.
class Busy extends StatelessWidget {
  const Busy({super.key, required this.on, required this.child});
  final bool on;
  final Widget child;

  @override
  Widget build(BuildContext context) =>
      on ? Row(mainAxisSize: MainAxisSize.min, spacing: 8, children: [const Spinner(), Flexible(child: child)]) : child;
}
