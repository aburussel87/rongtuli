import 'package:material_ui/material_ui.dart';

import 'loader_picture.dart';
import 'spinner.dart';

export 'spinner.dart';

/// Every loading state of the app comes from this folder:
///   loader_picture.dart  the animated picture      spinner.dart  the small one for buttons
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
          child: SizedBox.square(dimension: small ? 64 : 144, child: const LoaderPicture()),
        ),
      );
}

/// While a whole page, or its main list, is loading.
class PageLoader extends StatelessWidget {
  const PageLoader({super.key});

  @override
  Widget build(BuildContext context) => SizedBox(height: MediaQuery.sizeOf(context).height * 0.5, child: const Center(child: Loader()));
}

/// While one card or panel of a page is loading.
class SectionLoader extends StatelessWidget {
  const SectionLoader({super.key, this.label = 'Loading'});
  final String label;

  @override
  Widget build(BuildContext context) => Padding(padding: const EdgeInsets.symmetric(vertical: 16), child: Center(child: Loader(small: true, label: label)));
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
