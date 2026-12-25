import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';

import '../core/theme/screen.dart';
import '../core/theme/theme.dart';
import '../widgets/loader/loader.dart';
import '../widgets/ui/card.dart';
import 'page_paint.dart';

/// Where a page goes: one full box, at least as tall as the navbar beside it and washed with its
/// section's paint. On phones it is a sheet from edge to edge. Not `boxed`: the page brings its own.
class PageBody extends StatefulWidget {
  const PageBody({super.key, required this.slivers, this.boxed = true, this.onRefresh, this.flush = false});

  /// For a page that isn't a long list.
  PageBody.of({super.key, required Widget child, this.boxed = true, this.onRefresh, this.flush = false}) : slivers = [SliverToBoxAdapter(child: child)];

  final List<Widget> slivers;
  final bool boxed;

  /// Starts at the box's top edge, as a profile's banner does.
  final bool flush;

  /// Pulling the page down on a phone.
  final Future<void> Function()? onRefresh;

  @override
  State<PageBody> createState() => _PageBodyState();
}

class _PageBodyState extends State<PageBody> {
  bool _refreshing = false;

  Future<void> _refresh() async {
    setState(() => _refreshing = true);
    try {
      await widget.onRefresh!();
    } catch (_) {
      // The page itself shows what went wrong.
    } finally {
      if (mounted) setState(() => _refreshing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final wide = context.isWide;
    final pad = wide ? 24.0 : 16.0;
    final paint = PagePaint.of(context);
    // Keeps this far ahead of the screen ready.
    Widget page = CustomScrollView(
      scrollCacheExtent: const ScrollCacheExtent.pixels(700),
      physics: widget.onRefresh == null ? null : const AlwaysScrollableScrollPhysics(),
      slivers: [
        if (_refreshing) const SliverToBoxAdapter(child: Center(child: Loader(small: true, label: 'Refreshing'))),
        if (!widget.boxed)
          SliverPadding(padding: EdgeInsets.symmetric(horizontal: context.isLaptop ? 0 : pad, vertical: 24), sliver: SliverMainAxisGroup(slivers: widget.slivers))
        else
          SliverPadding(
            padding: wide ? EdgeInsets.symmetric(vertical: 24, horizontal: context.isLaptop ? 0 : 24) : EdgeInsets.zero,
            sliver: DecoratedSliver(
              decoration: PageBoxDecoration(context.c, paint, rounded: wide),
              sliver: SliverPadding(
                padding: EdgeInsets.fromLTRB(pad, widget.flush ? 0 : 24, pad, 24),
                sliver: InBox(child: SliverMainAxisGroup(slivers: [...widget.slivers, const SliverFillRemaining(hasScrollBody: false, child: SizedBox())])),
              ),
            ),
          ),
      ],
    );
    if (widget.onRefresh != null && (isTouch || !kIsWeb)) page = RefreshIndicator.noSpinner(onRefresh: _refresh, child: page);
    return page;
  }
}
