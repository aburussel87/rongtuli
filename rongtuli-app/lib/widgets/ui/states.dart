import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../motion/paint_pan.dart';
import '../skeleton/skeleton.dart';
import 'button.dart';
import 'card.dart';

/// Nothing here yet, and what to do about it.
class Empty extends StatelessWidget {
  const Empty({super.key, required this.title, this.body, this.action});
  final String title;
  final String? body;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final content = Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 48),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        const SizedBox.square(
          dimension: 64,
          child: PaintPan(radius: BorderRadius.only(topLeft: Radius.elliptical(27, 29), topRight: Radius.elliptical(37, 26), bottomRight: Radius.elliptical(40, 38), bottomLeft: Radius.elliptical(24, 35)), round: Duration(seconds: 14)),
        ),
        const SizedBox(height: 16),
        Text(title, textAlign: TextAlign.center, style: context.title(18)),
        if (body != null)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 448), child: Text(body!, textAlign: TextAlign.center, style: context.text(14, colour: context.c.muted))),
          ),
        if (action != null) Padding(padding: const EdgeInsets.only(top: 20), child: action),
      ]),
    );
    // Inside a page's box an empty page needs no second box.
    if (InBox.of(context)) return ConstrainedBox(constraints: BoxConstraints(minHeight: MediaQuery.sizeOf(context).height * 0.45), child: Center(child: content));
    return TulioCard(child: SizedBox(width: double.infinity, child: content));
  }
}

/// An error in its place on the page.
class ErrorBox extends StatelessWidget {
  const ErrorBox(this.error, {super.key});
  final Object? error;

  @override
  Widget build(BuildContext context) {
    if (error == null) return const SizedBox.shrink();
    return Semantics(
      liveRegion: true,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        decoration: BoxDecoration(color: context.c.badSoft, borderRadius: BorderRadius.circular(16)),
        child: Text('$error', style: context.text(14, weight: 500, colour: context.c.badText)),
      ),
    );
  }
}

/// Something that loads: its shape, then the thing, or what went wrong with a way to try again.
/// While it loads again the old one stays.
class Loaded<T> extends StatelessWidget {
  const Loaded(this.value, {super.key, required this.builder, this.loader = const Skeleton(Shape.rows), this.retry, this.error});
  final AsyncValue<T> value;
  final Widget Function(T) builder;
  final Widget loader;
  final VoidCallback? retry;
  final Widget Function(Object)? error;

  @override
  Widget build(BuildContext context) {
    if (value.hasValue) return builder(value.requireValue);
    if (value.error case final e? when !value.isLoading) {
      return error?.call(e) ?? Empty(title: "This didn't load", body: '$e', action: retry == null ? null : Button('Try again', onTap: retry));
    }
    return loader;
  }
}
